import { apiFetch } from '@services/ApiClient';
import { Card } from '@types';

/** Lo que devuelve POST /api/define. `phonetic` viene sin barras. */
export interface WordDefinition {
    word: string;
    spanish_meaning: string;
    definition: string;
    phonetic: string;
    part_of_speech: string;
    examples: string[];
}

/** Para comparar palabras sin importar mayúsculas, espacios ni signos en los bordes. */
export const normalizeWord = (word: string) =>
    word.trim().toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');

export const DictionaryService = {
    /** Significado de una palabra o frase corta, según la oración donde aparece. Lanza ApiError. */
    async define(word: string, sentence?: string): Promise<WordDefinition> {
        const data = await apiFetch<Partial<WordDefinition>>('/api/define', {
            ai: true,
            body: { word: word.trim(), ...(sentence ? { sentence: sentence.trim() } : {}) },
        });
        return {
            word: typeof data.word === 'string' && data.word ? data.word : word.trim(),
            spanish_meaning: data.spanish_meaning ?? '',
            definition: data.definition ?? '',
            phonetic: data.phonetic ?? '',
            part_of_speech: data.part_of_speech ?? '',
            examples: Array.isArray(data.examples) ? data.examples.filter((e) => typeof e === 'string' && e) : [],
        };
    },

    /** Datos listos para `addCard` (store) o `DataService.createCard`. */
    buildCardData(deckId: string, def: WordDefinition, ctx?: { sentence?: string; sourceUrl?: string | null; title?: string }): Omit<Card, 'id' | 'created_at'> {
        // La frase de donde salió va primero entre los ejemplos: es el contexto real de lo que se vio.
        const sentence = ctx?.sentence?.trim();
        const watched = ctx?.title?.trim() ? `Visto en: ${ctx.title.trim().slice(0, 120)}` : null;
        const base = sentence ? [sentence, ...def.examples.filter((e) => e !== sentence)].slice(0, 3) : def.examples;
        // El título de lo que se veía va en la tarjeta siempre, también con un mazo existente.
        const examples = watched ? [...base.slice(0, 1), watched, ...base.slice(1)] : base;
        return {
            deck_id: deckId,
            front_word: def.word,
            definition: def.definition,
            spanish_meaning: def.spanish_meaning,
            phonetic: def.phonetic || null,
            examples,
            image_url: null,
            audio_url: null,
            audio_source: 'tts',
            source_url: ctx?.sourceUrl ?? null,
            status: 'new',
            next_review_at: null,
            interval: 0,
            ease_factor: 2.5,
        };
    },

    /** ¿Ya hay una tarjeta con esa palabra? */
    isInDeck(word: string, cards: Pick<Card, 'front_word'>[]): boolean {
        const target = normalizeWord(word);
        return cards.some((card) => normalizeWord(card.front_word) === target);
    },
};
