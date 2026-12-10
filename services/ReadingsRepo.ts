import { apiFetch, ApiError } from './ApiClient';

export type ReadingSource = 'generated' | 'pasted' | 'photo';
export type ReadingLevel = 'A2' | 'B1' | 'B2';

export interface ReadingQuestion {
    question: string;
    options: string[];
    answer_index: number;
}

export interface Reading {
    id: string;
    user_id: string;
    deck_id: string | null;
    source: ReadingSource;
    level: ReadingLevel | null;
    title: string;
    body: string;
    /** Palabras del mazo que el texto usa (para resaltarlas). */
    words: string[];
    questions: ReadingQuestion[];
    created_at: string;
}

export interface NewReading {
    deck_id: string | null;
    source: ReadingSource;
    level?: ReadingLevel | null;
    title: string;
    body: string;
    words?: string[];
    questions?: ReadingQuestion[];
}

const normalize = (row: Record<string, unknown>): Reading => ({
    ...(row as unknown as Reading),
    words: Array.isArray(row.words) ? (row.words as string[]) : [],
    questions: Array.isArray(row.questions) ? (row.questions as ReadingQuestion[]) : [],
});

/** Lecturas guardadas del usuario (tabla `readings`). Requiere sesión; los métodos lanzan si falla. */
export const ReadingsRepo = {
    async list(deckId: string): Promise<Reading[]> {
        const data = await apiFetch<Record<string, unknown>[]>(`/api/data/readings?deck_id=${encodeURIComponent(deckId)}`);
        return data.map(normalize);
    },

    async get(id: string): Promise<Reading | null> {
        try {
            return normalize(await apiFetch<Record<string, unknown>>(`/api/data/readings/${encodeURIComponent(id)}`));
        } catch (error) {
            if (error instanceof ApiError && error.code === 'not_found') return null;
            throw error;
        }
    },

    async save(reading: NewReading): Promise<Reading> {
        const data = await apiFetch<Record<string, unknown>>('/api/data/readings', { method: 'POST', body: { ...reading } });
        return normalize(data);
    },

    async remove(id: string): Promise<void> {
        await apiFetch(`/api/data/readings/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
};
