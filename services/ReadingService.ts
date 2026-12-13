import { apiFetch } from '@services/ApiClient';
import { normalizeWord } from '@services/DictionaryService';
import { ReadingLevel, ReadingQuestion } from '@services/ReadingsRepo';

export interface GeneratedReading {
    title: string;
    text: string;
    used_words: string[];
    questions: ReadingQuestion[];
}

export interface TextToken {
    text: string;
    isWord: boolean;
    /** Posición del primer carácter dentro del párrafo. */
    start: number;
}

const WORD_RE = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;

const isQuestion = (q: unknown): q is ReadingQuestion => {
    const item = q as Partial<ReadingQuestion> | null;
    return (
        !!item &&
        typeof item.question === 'string' &&
        Array.isArray(item.options) &&
        item.options.length >= 2 &&
        item.options.every((o) => typeof o === 'string') &&
        typeof item.answer_index === 'number' &&
        item.answer_index >= 0 &&
        item.answer_index < item.options.length
    );
};

export const ReadingService = {
    /** Pide a la API una lectura con esas palabras. Lanza ApiError. */
    async generate(words: string[], level: ReadingLevel, topic?: string): Promise<GeneratedReading> {
        const cleanTopic = topic?.trim();
        const data = await apiFetch<Partial<GeneratedReading>>('/api/reading/generate', {
            ai: true,
            body: { words, level, ...(cleanTopic ? { topic: cleanTopic } : {}) },
        });
        return {
            title: typeof data.title === 'string' ? data.title : '',
            text: typeof data.text === 'string' ? data.text : '',
            used_words: Array.isArray(data.used_words) ? data.used_words.filter((w) => typeof w === 'string') : [],
            questions: Array.isArray(data.questions) ? data.questions.filter(isQuestion) : [],
        };
    },
};

/** Parte un párrafo en palabras y no-palabras conservando espacios y signos. */
export function tokenize(paragraph: string): TextToken[] {
    const tokens: TextToken[] = [];
    let last = 0;
    for (const match of paragraph.matchAll(WORD_RE)) {
        const start = match.index ?? 0;
        if (start > last) tokens.push({ text: paragraph.slice(last, start), isWord: false, start: last });
        tokens.push({ text: match[0], isWord: true, start });
        last = start + match[0].length;
    }
    if (last < paragraph.length) tokens.push({ text: paragraph.slice(last), isWord: false, start: last });
    return tokens;
}

/** La oración del párrafo que contiene la posición dada. */
export function sentenceAt(paragraph: string, offset: number): string {
    const re = /[^.!?\n]+[.!?]*\s*/g;
    for (const match of paragraph.matchAll(re)) {
        const start = match.index ?? 0;
        if (offset >= start && offset < start + match[0].length) return clipAround(match[0], offset - start);
    }
    return clipAround(paragraph, offset);
}

/** Tope del contexto que se manda con una palabra (la API acepta hasta 400 caracteres). */
const MAX_SENTENCE = 300;

/** Un texto sin puntuación puede ser larguísimo: se queda con las palabras cercanas a la posición. */
function clipAround(text: string, offset: number): string {
    const trimmed = text.trim();
    if (trimmed.length <= MAX_SENTENCE) return trimmed;
    const half = MAX_SENTENCE / 2;
    let from = Math.max(0, Math.min(offset - half, text.length - MAX_SENTENCE));
    let to = Math.min(text.length, from + MAX_SENTENCE);
    if (from > 0) {
        const space = text.indexOf(' ', from);
        if (space !== -1 && space < offset) from = space + 1;
    }
    if (to < text.length) {
        const space = text.lastIndexOf(' ', to);
        if (space > offset) to = space;
    }
    return text.slice(from, to).trim();
}

export function splitParagraphs(body: string): string[] {
    return body
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean);
}

/** Formas base posibles de una palabra: plural -s/-es/-ies, -ed, -ing. */
export function wordForms(word: string): string[] {
    const w = normalizeWord(word).replace(/['’]s$/, '');
    const forms = new Set<string>([w]);
    const add = (f: string) => {
        if (f.length >= 3) forms.add(f);
    };
    const undouble = (stem: string) => {
        if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) add(stem.slice(0, -1));
    };
    if (w.endsWith('ies')) add(w.slice(0, -3) + 'y');
    if (w.endsWith('es')) add(w.slice(0, -2));
    if (w.endsWith('s')) add(w.slice(0, -1));
    if (w.endsWith('ed')) {
        const stem = w.slice(0, -2);
        add(stem);
        add(stem + 'e');
        add(w.slice(0, -1));
        undouble(stem);
        if (stem.endsWith('i')) add(stem.slice(0, -1) + 'y');
    }
    if (w.endsWith('ing')) {
        const stem = w.slice(0, -3);
        add(stem);
        add(stem + 'e');
        undouble(stem);
    }
    return [...forms];
}

export function matchesWordSet(word: string, set: Set<string>): boolean {
    return wordForms(word).some((form) => set.has(form));
}
