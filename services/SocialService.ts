import { apiFetch, authHeaders } from './ApiClient';
import { CommunityPersonDecksResponse, Profile, PublicDeck, PublicDeckPreviewResponse } from '../types';

const API_BASE_URL = process.env.EXPO_PUBLIC_FLASHCARD_API_URL || 'http://192.168.1.18:3000';

/** GET público que manda la sesión si existe; si la API la rechaza (token vencido) reintenta sin ella. */
async function publicGet(path: string): Promise<Response> {
  const headers = await authHeaders();
  const response = await fetch(`${API_BASE_URL}${path}`, { headers });
  if (response.status === 401 && headers.Authorization) return fetch(`${API_BASE_URL}${path}`);
  return response;
}

export type ReportReason = 'inappropriate' | 'spam' | 'harassment' | 'rights' | 'other';
export type BlockedPerson = { user_id: string; username: string | null; full_name: string | null; avatar_url: string | null; blocked_at: string };

export const SocialService = {
  async getExploreDecks(page: number = 1, userId?: string): Promise<PublicDeck[]> {
    const params = new URLSearchParams({
      page: String(page),
      limit: '20',
    });
    if (userId) params.set('user_id', userId);

    const response = await publicGet(`/api/community/explore?${params.toString()}`);
    if (!response.ok) throw new Error('Failed to fetch explore decks');
    return response.json();
  },

  async searchPeople(query: string = '', page: number = 1): Promise<Profile[]> {
    const response = await publicGet(`/api/community/people?query=${encodeURIComponent(query)}&page=${page}&limit=20`);
    if (!response.ok) throw new Error('Failed to search people');
    return response.json();
  },

  async getPersonPublicDecks(userId: string, viewerUserId?: string): Promise<CommunityPersonDecksResponse> {
    const params = new URLSearchParams({ user_id: userId });
    if (viewerUserId) params.set('viewer_user_id', viewerUserId);

    const response = await publicGet(`/api/community/person-decks?${params.toString()}`);
    if (!response.ok) throw new Error('Failed to fetch public decks for person');
    return response.json();
  },

  async toggleLike(deckId: string, userId: string): Promise<boolean> {
    const data = await apiFetch<{ liked: boolean }>('/api/community/like', { method: 'POST', body: { deck_id: deckId, user_id: userId } });
    return data.liked;
  },

  async getDeckPreview(deckId: string): Promise<PublicDeckPreviewResponse> {
    const response = await publicGet(`/api/community/deck-preview?deck_id=${encodeURIComponent(deckId)}`);
    if (!response.ok) throw new Error('Failed to fetch deck preview');
    return response.json();
  },

  async importSelectedCards(deckId: string, userId: string, cardIds: string[], deckTitle?: string): Promise<{ new_deck_id: string; imported_count: number }> {
    return apiFetch('/api/community/import', { method: 'POST', body: { deck_id: deckId, user_id: userId, card_ids: cardIds, deck_title: deckTitle } });
  },

  async forkDeck(deckId: string, userId: string): Promise<string> {
    const data = await apiFetch<{ new_deck_id: string }>('/api/community/fork', { method: 'POST', body: { deck_id: deckId, user_id: userId } });
    return data.new_deck_id;
  },

  async report(targetType: 'deck' | 'profile', targetId: string, reason: ReportReason, note: string): Promise<void> {
    await apiFetch('/api/community/report', { method: 'POST', body: { target_type: targetType, target_id: targetId, reason, ...(note.trim() ? { note: note.trim() } : {}) } });
  },

  async block(userId: string): Promise<void> {
    await apiFetch('/api/blocks', { method: 'POST', body: { user_id: userId } });
  },

  async unblock(userId: string): Promise<void> {
    await apiFetch(`/api/blocks/${encodeURIComponent(userId)}`, { method: 'DELETE' });
  },

  async listBlocks(): Promise<BlockedPerson[]> {
    return apiFetch<BlockedPerson[]>('/api/blocks');
  },
};
