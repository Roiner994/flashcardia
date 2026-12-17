import { AppSession } from '@lib/auth';
import { Card, Deck, Profile } from '../types';

export { Card, Deck };

export interface StreakSlice {
    profile: Profile | null;
    loadProfile: (userId: string) => Promise<void>;
    checkStreak: (userId: string) => Promise<{ celebration: boolean; shieldUsed: boolean; current_streak: number } | null>;
}

export interface AuthSlice {
    session: AppSession | null;
    checkSession: () => Promise<void>;
    initAuthListener: () => () => void;
    signOut: () => Promise<void>;
    updateProfile: (updates: { full_name?: string; avatar_url?: string; username?: string }) => Promise<void>;
    updatePassword: (current: string, next: string) => Promise<void>;
}

export interface SettingsSlice {
    dailyNewLimit: number;
    themeMode: 'light' | 'dark' | 'system';
    hasSeenOnboarding: boolean;
    setDailyLimit: (limit: number) => void;
    setThemeMode: (mode: 'light' | 'dark' | 'system') => void;
    completeOnboarding: (goal?: string) => Promise<void>;
    loadSettings: () => Promise<void>;
}

export interface DecksSlice {
    decks: Deck[];
    isDecksLoading: boolean;
    loadDecks: () => Promise<void>;
    createDeck: (title: string, isPublic?: boolean) => Promise<void>;
    updateDeck: (id: string, deckData: Partial<Deck>) => Promise<void>;
    deleteDeck: (id: string) => Promise<void>;
}

export interface CardsSlice {
    currentCards: Card[];
    allCards: Card[];
    isCardsLoading: boolean;
    loadCards: (deckId: string) => Promise<void>;
    loadDueAllDecks: () => Promise<Card[]>;
    loadAllCards: () => Promise<void>;
    addCard: (card: Omit<Card, 'id' | 'created_at'>) => Promise<void>;
    updateCard: (id: string, updates: Partial<Omit<Card, 'id' | 'created_at'>>) => Promise<void>;
}

export interface ReviewSlice {
    updateCardSRS: (id: string, rating: 'again' | 'hard' | 'good' | 'easy') => Promise<void>;
}

export type ResumeItem = {
    kind: 'reading' | 'video' | 'book';
    title: string;
    href: string;
    at: string;
};

export interface MenuSlice {
    lastOpened: ResumeItem | null;
    lastCaptureDeckId: string | null;
    setLastOpened: (item: ResumeItem) => void;
    setLastCaptureDeckId: (id: string) => void;
    loadMenuState: () => Promise<void>;
    /** Sube al bloquear o desbloquear: Comunidad vuelve a pedir su lista. */
    communityVersion: number;
    bumpCommunity: () => void;
}

export type StoreState = AuthSlice & SettingsSlice & DecksSlice & CardsSlice & ReviewSlice & StreakSlice & MenuSlice;
