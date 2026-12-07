import { supabase } from '@lib/supabase';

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
        const { data, error } = await supabase
            .from('readings')
            .select('*')
            .eq('deck_id', deckId)
            .order('created_at', { ascending: false });
        if (error) throw error;
        return (data ?? []).map(normalize);
    },

    async get(id: string): Promise<Reading | null> {
        const { data, error } = await supabase.from('readings').select('*').eq('id', id).maybeSingle();
        if (error) throw error;
        return data ? normalize(data) : null;
    },

    async save(reading: NewReading): Promise<Reading> {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user) throw new Error('not_logged_in');
        const { data, error } = await supabase
            .from('readings')
            .insert({
                user_id: session.user.id,
                deck_id: reading.deck_id,
                source: reading.source,
                level: reading.level ?? null,
                title: reading.title,
                body: reading.body,
                words: reading.words ?? [],
                questions: reading.questions ?? [],
            })
            .select()
            .single();
        if (error) throw error;
        return normalize(data);
    },

    async remove(id: string): Promise<void> {
        const { error } = await supabase.from('readings').delete().eq('id', id);
        if (error) throw error;
    },
};
