import { DataService } from '@services/DataService';
import { Card } from '@types';
import { StateCreator } from 'zustand';
import { CardsSlice, StoreState } from '../types';

/** Qué tarjetas toca repasar hoy: las vencidas más las nuevas hasta el límite diario. */
export const selectDueCards = (allDeckCards: Card[], newCardsLimit: number): Card[] => {
    const now = new Date();

    const dueCards = allDeckCards.filter((card) => {
        if (card.status === 'new') return false;
        if (!card.next_review_at) return true;
        return new Date(card.next_review_at) <= now;
    });

    const newCards = allDeckCards
        .filter((card) => card.status === 'new')
        .slice(0, newCardsLimit);

    return [...dueCards, ...newCards];
};

const selectCurrentCards = (
    allDeckCards: Card[],
    deckId: string,
    get: () => StoreState,
) => {
    const deck = get().decks.find((item) => item.id === deckId);
    return selectDueCards(allDeckCards, deck?.daily_new_limit ?? get().dailyNewLimit);
};

export const createCardsSlice: StateCreator<
    StoreState,
    [],
    [],
    CardsSlice
> = (set, get) => ({
    currentCards: [],
    allCards: [],
    isCardsLoading: false,

    loadCards: async (deckId: string) => {
        set({ isCardsLoading: true });
        try {
            const allDeckCards = await DataService.getCards(deckId);
            set({ currentCards: selectCurrentCards(allDeckCards, deckId, get) });
        } catch (error) {
            console.error('Failed to load cards', error);
        } finally {
            set({ isCardsLoading: false });
        }
    },

    loadDueAllDecks: async () => {
        try {
            const cards = await DataService.getAllCards();
            const byDeck = new Map<string, Card[]>();
            for (const card of cards) {
                const list = byDeck.get(card.deck_id) ?? [];
                list.push(card);
                byDeck.set(card.deck_id, list);
            }
            const decks = get().decks;
            const due: Card[] = [];
            byDeck.forEach((deckCards, deckId) => {
                const deck = decks.find((item) => item.id === deckId);
                due.push(...selectDueCards(deckCards, deck?.daily_new_limit ?? get().dailyNewLimit));
            });
            return due;
        } catch (error) {
            console.error('Failed to load due cards of all decks', error);
            return [];
        }
    },

    loadAllCards: async () => {
        set({ isCardsLoading: true });
        try {
            const cards = await DataService.getAllCards();
            set({ allCards: cards });
        } catch (error) {
            console.error('Failed to load all cards', error);
        } finally {
            set({ isCardsLoading: false });
        }
    },

    addCard: async (card: Omit<Card, 'id' | 'created_at'>) => {
        try {
            const createdCard = await DataService.createCard(card);
            const previousAllCards = get().allCards.filter((item) => item.id !== createdCard.id);

            set({
                allCards: [createdCard, ...previousAllCards],
            });

            const deckCards = await DataService.getCards(card.deck_id);
            set({
                currentCards: selectCurrentCards(deckCards, card.deck_id, get),
            });
        } catch (error) {
            console.error('Failed to add card', error);
            throw error;
        }
    },

    updateCard: async (id: string, updates: Partial<Omit<Card, 'id' | 'created_at'>>) => {
        try {
            const updatedCard = await DataService.updateCard(id, updates);
            if (!updatedCard) return;

            const replaceCard = (cards: Card[]) =>
                cards.map((card) => (card.id === id ? updatedCard : card));

            set({
                allCards: replaceCard(get().allCards),
                currentCards: replaceCard(get().currentCards),
            });

            const deckCards = await DataService.getCards(updatedCard.deck_id);
            set({
                currentCards: selectCurrentCards(deckCards, updatedCard.deck_id, get),
            });
        } catch (error) {
            console.error('Failed to update card', error);
            throw error;
        }
    },
});
