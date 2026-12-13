import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { getSession, onAuthChange } from '../lib/auth';
import { apiFetch } from './ApiClient';
import { Card, Deck } from '../types';

const LOCAL_DECKS_KEY = 'local_decks';
const LOCAL_CARDS_KEY = 'local_cards';

// Cache the userId to avoid repeated getSession() calls
let cachedUserId: string | null | undefined = undefined; // undefined = not yet fetched

// Listen for auth state changes to invalidate cache
onAuthChange((session) => {
  cachedUserId = session?.user?.id ?? null;
});

export const DataService = {
  normalizeCard(card: Partial<Card>): Card {
    return {
      id: card.id || Crypto.randomUUID(),
      deck_id: card.deck_id || '',
      front_word: card.front_word || '',
      definition: card.definition || '',
      spanish_meaning: card.spanish_meaning || '',
      phonetic: card.phonetic ?? null,
      examples: Array.isArray(card.examples) ? card.examples : [],
      image_url: card.image_url ?? null,
      audio_url: card.audio_url ?? null,
      audio_source: card.audio_source ?? 'tts',
      source_url: card.source_url ?? null,
      status: card.status || 'new',
      next_review_at: card.next_review_at ?? null,
      interval: card.interval ?? 0,
      ease_factor: card.ease_factor ?? 2.5,
      created_at: card.created_at || new Date().toISOString(),
    };
  },

  async getUserId(): Promise<string | null> {
    if (cachedUserId !== undefined) return cachedUserId;
    const session = await getSession();
    cachedUserId = session?.user?.id ?? null;
    return cachedUserId;
  },

  async getDecks(): Promise<Deck[]> {
    const userId = await this.getUserId();

    if (userId) {
      return apiFetch<Deck[]>('/api/data/decks');
    } else {
      const json = await AsyncStorage.getItem(LOCAL_DECKS_KEY);
      const decks: Deck[] = json ? JSON.parse(json) : [];
      return decks.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }
  },

  async createDeck(title: string, isPublic: boolean = false): Promise<Deck> {
    const userId = await this.getUserId();
    const newDeck: Deck = {
      id: Crypto.randomUUID(),
      title,
      user_id: userId,
      created_at: new Date().toISOString(),
      is_public: isPublic,
      likes_count: 0,
      downloads_count: 0,
      tags: [],
    };

    if (userId) {
      return apiFetch<Deck>('/api/data/decks', { method: 'POST', body: { title, is_public: isPublic } });
    } else {
      const decks = await this.getDecks();
      decks.unshift(newDeck);
      await AsyncStorage.setItem(LOCAL_DECKS_KEY, JSON.stringify(decks));
      return newDeck;
    }
  },

  async updateDeck(id: string, deckData: Partial<Deck>): Promise<void> {
    const userId = await this.getUserId();

    if (userId) {
      const { title, is_public, daily_new_limit, tags } = deckData;
      await apiFetch(`/api/data/decks/${encodeURIComponent(id)}`, { method: 'PATCH', body: { title, is_public, daily_new_limit, tags } });
    } else {
      const decks = await this.getDecks();
      const index = decks.findIndex(d => d.id === id);
      if (index !== -1) {
        decks[index] = { ...decks[index], ...deckData };
        await AsyncStorage.setItem(LOCAL_DECKS_KEY, JSON.stringify(decks));
      }
    }
  },

  async deleteDeck(id: string): Promise<void> {
    const userId = await this.getUserId();

    if (userId) {
      await apiFetch(`/api/data/decks/${encodeURIComponent(id)}`, { method: 'DELETE' });
    } else {
      const decks = await this.getDecks();
      const filtered = decks.filter(d => d.id !== id);
      await AsyncStorage.setItem(LOCAL_DECKS_KEY, JSON.stringify(filtered));

      // Cascade delete cards
      const cards = await this.getAllLocalCards();
      const filteredCards = cards.filter(c => c.deck_id !== id);
      await AsyncStorage.setItem(LOCAL_CARDS_KEY, JSON.stringify(filteredCards));
    }
  },

  async getCards(deckId: string): Promise<Card[]> {
    const userId = await this.getUserId();

    if (userId) {
      const cards = await apiFetch<Card[]>(`/api/data/cards?deck_id=${encodeURIComponent(deckId)}`);
      return cards.map(card => this.normalizeCard(card));
    } else {
      const cards = await this.getAllLocalCards();
      return cards
        .filter(c => c.deck_id === deckId)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }
  },

  async getAllCards(): Promise<Card[]> {
    const userId = await this.getUserId();

    if (userId) {
      const cards = await apiFetch<Card[]>('/api/data/cards?all=1');
      return cards.map(card => this.normalizeCard(card));
    } else {
      return await this.getAllLocalCards();
    }
  },

  // Helper for local cards
  async getAllLocalCards(): Promise<Card[]> {
    const json = await AsyncStorage.getItem(LOCAL_CARDS_KEY);
    const cards: Partial<Card>[] = json ? JSON.parse(json) : [];
    return cards.map((card) => this.normalizeCard(card));
  },

  async createCard(cardData: Omit<Card, 'id' | 'created_at'>): Promise<Card> {
    const userId = await this.getUserId();

    if (userId) {
      const data = await apiFetch<Card>('/api/data/cards', { method: 'POST', body: { ...cardData } });
      return this.normalizeCard(data);
    } else {
      const newCard: Card = this.normalizeCard({
        ...cardData,
        id: Crypto.randomUUID(),
        created_at: new Date().toISOString(),
      });

      const cards = await this.getAllLocalCards();
      cards.unshift(newCard);
      await AsyncStorage.setItem(LOCAL_CARDS_KEY, JSON.stringify(cards));
      return newCard;
    }
  },

  async updateCard(id: string, updates: Partial<Omit<Card, 'id' | 'created_at'>>): Promise<Card | null> {
    const userId = await this.getUserId();

    if (userId) {
      const fields = { ...updates };
      delete fields.deck_id;
      const data = await apiFetch<Card>(`/api/data/cards/${encodeURIComponent(id)}`, { method: 'PATCH', body: fields });
      return this.normalizeCard(data);
    } else {
      const cards = await this.getAllLocalCards();
      const index = cards.findIndex(c => c.id === id);
      if (index === -1) return null;

      const updatedCard = this.normalizeCard({
        ...cards[index],
        ...updates,
      });
      cards[index] = updatedCard;
      await AsyncStorage.setItem(LOCAL_CARDS_KEY, JSON.stringify(cards));
      return updatedCard;
    }
  },

  async updateCardSRS(id: string, srsData: Partial<Pick<Card, 'status' | 'next_review_at' | 'interval' | 'ease_factor'>>): Promise<void> {
    const userId = await this.getUserId();

    if (userId) {
      await apiFetch(`/api/data/cards/${encodeURIComponent(id)}`, { method: 'PATCH', body: srsData });
    } else {
      const cards = await this.getAllLocalCards();
      const index = cards.findIndex(c => c.id === id);
      if (index !== -1) {
        cards[index] = { ...cards[index], ...srsData };
        await AsyncStorage.setItem(LOCAL_CARDS_KEY, JSON.stringify(cards));
      }
    }
  },

  async deleteCard(id: string): Promise<void> {
    const userId = await this.getUserId();

    if (userId) {
      await apiFetch(`/api/data/cards/${encodeURIComponent(id)}`, { method: 'DELETE' });
    } else {
      const cards = await this.getAllLocalCards();
      const filtered = cards.filter(c => c.id !== id);
      await AsyncStorage.setItem(LOCAL_CARDS_KEY, JSON.stringify(filtered));
    }
  },

  async updateCardStatus(id: string, status: Card['status']): Promise<void> {
    const userId = await this.getUserId();

    if (userId) {
      await apiFetch(`/api/data/cards/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status } });
    } else {
      const cards = await this.getAllLocalCards();
      const index = cards.findIndex(c => c.id === id);
      if (index !== -1) {
        cards[index].status = status;
        await AsyncStorage.setItem(LOCAL_CARDS_KEY, JSON.stringify(cards));
      }
    }
  },

  // Expose pure local getters for MigrationService
  async getLocalDecks(): Promise<Deck[]> {
    const json = await AsyncStorage.getItem(LOCAL_DECKS_KEY);
    return json ? JSON.parse(json) : [];
  },

  async clearLocalData(): Promise<void> {
    await AsyncStorage.removeItem(LOCAL_DECKS_KEY);
    await AsyncStorage.removeItem(LOCAL_CARDS_KEY);
  },

  async uploadCardMedia(uri: string, deckId: string, kind: 'image' | 'audio'): Promise<string> {
    const userId = await this.getUserId();
    if (!uri || !userId) return uri;

    const cleanUri = uri.split('?')[0];
    const extFromUri = cleanUri.includes('.') ? cleanUri.split('.').pop()?.toLowerCase() : undefined;
    const response = await fetch(uri);
    const sourceType = response.headers.get('Content-Type')?.split(';')[0];
    const extensions: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'audio/wav': 'wav', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/webm': 'webm', 'audio/ogg': 'ogg' };
    const fileExt = (sourceType && extensions[sourceType]) || extFromUri || (kind === 'image' ? 'jpg' : 'm4a');
    const contentType = sourceType ||
      kind === 'image'
        ? `image/${fileExt === 'jpg' ? 'jpeg' : fileExt}`
        : fileExt === 'wav'
          ? 'audio/wav'
          : fileExt === 'mp3'
            ? 'audio/mpeg'
            : 'audio/mp4';
    const arrayBuffer = await response.arrayBuffer();
    const data = await apiFetch<{ url: string }>(`/api/media?kind=card-${kind}&deck_id=${encodeURIComponent(deckId)}&ext=${encodeURIComponent(fileExt)}`, {
      method: 'POST', body: arrayBuffer, headers: { 'Content-Type': contentType },
    });
    return data.url;
  }
};
