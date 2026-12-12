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
    buildCardData(deckId: string, def: WordDefinition): Omit<Card, 'id' | 'created_at'> {
        return {
            deck_id: deckId,
            front_word: def.word,
            definition: def.definition,
            spanish_meaning: def.spanish_meaning,
            phonetic: def.phonetic || null,
            examples: def.examples,
            image_url: null,
            audio_url: null,
            audio_source: 'tts',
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
