// Ancho de la columna de contenido en pantallas anchas (web/tablet): igual que la vista del mazo.
export const CONTENT_MAX_WIDTH = 760;
export const CENTERED_COLUMN = { width: "100%", maxWidth: CONTENT_MAX_WIDTH, alignSelf: "center" } as const;

export const CARD_STATUS = {
    NEW: 'new',
    LEARNING: 'learning',
    REVIEW: 'review',
    MASTERED: 'mastered',
} as const;

export type CardStatus = typeof CARD_STATUS[keyof typeof CARD_STATUS];

export const CHALLENGE_DIFFICULTY = {
    EASY: 'easy',
    HARD: 'hard',
} as const;

export type ChallengeDifficulty = typeof CHALLENGE_DIFFICULTY[keyof typeof CHALLENGE_DIFFICULTY];

export const SRS_RATING = {
    AGAIN: 'again',
    HARD: 'hard',
    GOOD: 'good',
    EASY: 'easy',
} as const;

export type SRSRating = typeof SRS_RATING[keyof typeof SRS_RATING];

export const ROUTES = {
    CHALLENGE_ACTIVE: '/challenge/active',
    REVIEW_SESSION: (id: string) => `/review/${id}` as const,
    DECK_DETAILS: (id: string) => `/deck/${id}` as const,
    DECK_CARDS: (id: string) => `/deck/${id}/cards` as const,
    AUTH_LOGIN: '/(auth)/login',
    CHANGE_PASSWORD: '/change-password',
} as const;

// --- Tiendas ---------------------------------------------------------------
export const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL || 'https://flashcardia.roiner123.workers.dev';
export const SUPPORT_EMAIL = 'team.flashcardia@gmail.com';
export const PLAY_PACKAGE = 'com.roiner.flashcardia';
/** 1 = compilación de tienda (sin avisos de «próximamente»). */
export const STORE_BUILD = process.env.EXPO_PUBLIC_STORE_BUILD === '1';
/** 1 = oculta YouTube (y el dictado, que vive ahí). Por defecto visible. */
export const HIDE_YOUTUBE = process.env.EXPO_PUBLIC_HIDE_YOUTUBE === '1';
export const legalUrl = (page: 'privacy' | 'terms' | 'delete-account', lang: string) =>
    `${WEB_URL}/${page}.html?lang=${lang.startsWith('es') ? 'es' : 'en'}`;
