import type { Card } from "@types";

export type GameId = "pairs" | "fill" | "listen" | "order";
export const GAME_IDS: GameId[] = ["pairs", "fill", "listen", "order"];

export const MIN_CARDS = 4;
export const PAIRS_COUNT = 6;
export const FILL_ROUNDS = 8;
export const LISTEN_ROUNDS = 8;
export const ORDER_ROUNDS = 6;
export const OPTIONS_COUNT = 4;
export const ORDER_MIN_WORDS = 4;
export const ORDER_MAX_WORDS = 12;

export type Rng = () => number;

export const isGameId = (value: string | undefined): value is GameId =>
    value !== undefined && (GAME_IDS as string[]).includes(value);

// ---- Utilidades -------------------------------------------------------

/** Fisher-Yates. No modifica el arreglo original. */
export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}

/** m:ss */
export function formatTime(ms: number): string {
    const total = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${s < 10 ? "0" : ""}${s}`;
}

const isPriority = (c: Card) => c.status === "new" || c.status === "learning";

/** Baraja y deja primero las tarjetas nuevas o en aprendizaje. */
export function prioritize(cards: readonly Card[], rng: Rng = Math.random): Card[] {
    const shuffled = shuffle(cards, rng);
    return [...shuffled.filter(isPriority), ...shuffled.filter((c) => !isPriority(c))];
}

const clean = (s: string | null | undefined) => (s ?? "").trim();

/** Tarjetas con palabra, sin repetir la palabra. */
function uniqueByWord(cards: readonly Card[]): Card[] {
    const seen = new Set<string>();
    const out: Card[] = [];
    for (const c of cards) {
        const key = clean(c.front_word).toLowerCase();
        if (!key || seen.has(key)) continue;
        seen.add(key);
        out.push(c);
    }
    return out;
}

// ---- Completa la frase ------------------------------------------------

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export interface BlankedSentence {
    /** La frase con la palabra reemplazada por _____ */
    blanked: string;
    /** La frase original. */
    full: string;
}

/**
 * Busca la palabra (sin mayúsculas, con terminaciones simples) en la frase y la
 * reemplaza por `_____`. Devuelve null si no aparece.
 */
export function blankSentence(sentence: string, word: string): BlankedSentence | null {
    const w = clean(word);
    const s = clean(sentence);
    if (!w || !s) return null;
    const body = w.split(/\s+/).map(escapeRegExp).join("\\s+");
    const suffixes = "(?:s|es|ed|ing|d)?";
    let alternatives = `${body}${suffixes}`;
    // make → making / made-like "making", "maked" no, pero sí "making"
    if (/e$/i.test(w) && w.length > 2) {
        const stem = w.split(/\s+/).map(escapeRegExp).join("\\s+").replace(/e$/i, "");
        alternatives += `|${stem}(?:ing|ed)`;
    }
    const re = new RegExp(
        `(^|[^A-Za-z\\u00C0-\\u017F])(${alternatives})(?![A-Za-z\\u00C0-\\u017F]|['’](?:t|re|ll|ve|d|m)\\b)`,
        "i"
    );
    const m = re.exec(s);
    if (!m) return null;
    const start = m.index + m[1].length;
    const end = start + m[2].length;
    return { blanked: `${s.slice(0, start)}_____${s.slice(end)}`, full: s };
}

/** Primera frase de la tarjeta donde aparece la palabra (se elige al azar entre las que sirven). */
export function pickFillSentence(card: Card, rng: Rng = Math.random): BlankedSentence | null {
    const options: BlankedSentence[] = [];
    for (const ex of card.examples ?? []) {
        const b = blankSentence(ex, card.front_word);
        if (b) options.push(b);
    }
    if (options.length === 0) return null;
    return options[Math.floor(rng() * options.length)];
}

// ---- Rondas de opción múltiple (fill y listen) -------------------------

export interface ChoiceRound {
    id: string;
    cardId: string;
    /** Palabra correcta. */
    answer: string;
    /** Frase con hueco (solo fill). */
    blanked: string | null;
    /** Frase completa (solo fill). */
    full: string | null;
    meaning: string;
    options: string[];
}

function buildOptions(card: Card, all: readonly Card[], rng: Rng): string[] | null {
    const answer = clean(card.front_word);
    const seen = new Set<string>([answer.toLowerCase()]);
    const distractors: string[] = [];
    for (const other of shuffle(all, rng)) {
        const w = clean(other.front_word);
        const key = w.toLowerCase();
        if (!w || seen.has(key)) continue;
        seen.add(key);
        distractors.push(w);
        if (distractors.length === OPTIONS_COUNT - 1) break;
    }
    if (distractors.length < OPTIONS_COUNT - 1) return null;
    return shuffle([answer, ...distractors], rng);
}

export function buildFillRounds(cards: readonly Card[], rng: Rng = Math.random): ChoiceRound[] {
    const rounds: ChoiceRound[] = [];
    for (const card of prioritize(uniqueByWord(cards), rng)) {
        if (rounds.length >= FILL_ROUNDS) break;
        const sentence = pickFillSentence(card, rng);
        if (!sentence) continue;
        const options = buildOptions(card, cards, rng);
        if (!options) continue;
        rounds.push({
            id: card.id,
            cardId: card.id,
            answer: clean(card.front_word),
            blanked: sentence.blanked,
            full: sentence.full,
            meaning: clean(card.spanish_meaning),
            options,
        });
    }
    return rounds;
}

export function buildListenRounds(cards: readonly Card[], rng: Rng = Math.random): ChoiceRound[] {
    const rounds: ChoiceRound[] = [];
    for (const card of prioritize(uniqueByWord(cards), rng)) {
        if (rounds.length >= LISTEN_ROUNDS) break;
        const options = buildOptions(card, cards, rng);
        if (!options) continue;
        rounds.push({
            id: card.id,
            cardId: card.id,
            answer: clean(card.front_word),
            blanked: null,
            full: null,
            meaning: clean(card.spanish_meaning),
            options,
        });
    }
    return rounds;
}

// ---- Ordena la frase --------------------------------------------------

export interface OrderTile {
    /** Posición original de la palabra en la frase (identifica la ficha). */
    id: number;
    text: string;
}

export interface OrderRound {
    id: string;
    cardId: string;
    sentence: string;
    word: string;
    meaning: string;
    tiles: OrderTile[];
}

export function splitWords(sentence: string): string[] {
    return clean(sentence).split(/\s+/).filter(Boolean);
}

export function isOrderable(sentence: string): boolean {
    const n = splitWords(sentence).length;
    return n >= ORDER_MIN_WORDS && n <= ORDER_MAX_WORDS;
}

/** Quita mayúsculas, espacios sobrantes y signos al final. */
export function normalizeSentence(s: string): string {
    return splitWords(s)
        .join(" ")
        .toLowerCase()
        .replace(/[.!?¿¡,;:…"”’']+$/u, "")
        .trim();
}

export function checkOrder(placed: readonly string[], sentence: string): boolean {
    return normalizeSentence(placed.join(" ")) === normalizeSentence(sentence);
}

export function buildOrderRounds(cards: readonly Card[], rng: Rng = Math.random): OrderRound[] {
    const rounds: OrderRound[] = [];
    for (const card of prioritize(cards, rng)) {
        if (rounds.length >= ORDER_ROUNDS) break;
        const sentences = (card.examples ?? []).map(clean).filter(isOrderable);
        if (sentences.length === 0) continue;
        const sentence = sentences[Math.floor(rng() * sentences.length)];
        const words = splitWords(sentence);
        const tiles: OrderTile[] = words.map((text, id) => ({ id, text }));
        let mixed = shuffle(tiles, rng);
        // Evita que salga ya en orden (si todas las palabras son distintas se reintenta).
        for (let tries = 0; tries < 5 && mixed.every((t, i) => t.id === i); tries++) {
            mixed = shuffle(tiles, rng);
        }
        rounds.push({
            id: card.id,
            cardId: card.id,
            sentence,
            word: clean(card.front_word),
            meaning: clean(card.spanish_meaning),
            tiles: mixed,
        });
    }
    return rounds;
}

// ---- Parejas ----------------------------------------------------------

export interface PairItem {
    cardId: string;
    word: string;
    meaning: string;
}

/** Tarjetas con palabra y significado, sin palabra ni significado repetidos. */
export function pairableCards(cards: readonly Card[]): Card[] {
    const words = new Set<string>();
    const meanings = new Set<string>();
    const out: Card[] = [];
    for (const c of cards) {
        const w = clean(c.front_word).toLowerCase();
        const m = clean(c.spanish_meaning).toLowerCase();
        if (!w || !m || words.has(w) || meanings.has(m)) continue;
        words.add(w);
        meanings.add(m);
        out.push(c);
    }
    return out;
}

export interface PairsSetup {
    left: PairItem[];
    right: PairItem[];
}

export function buildPairs(cards: readonly Card[], rng: Rng = Math.random): PairsSetup {
    const chosen = prioritize(pairableCards(cards), rng).slice(0, PAIRS_COUNT);
    const items: PairItem[] = chosen.map((c) => ({
        cardId: c.id,
        word: clean(c.front_word),
        meaning: clean(c.spanish_meaning),
    }));
    return { left: shuffle(items, rng), right: shuffle(items, rng) };
}

// ---- Disponibilidad y récords -----------------------------------------

export type UnavailableReason = "needs_examples" | "needs_meanings" | "needs_words";

export interface Availability {
    ok: boolean;
    reason?: UnavailableReason;
}

export function gameAvailability(cards: readonly Card[]): Record<GameId, Availability> {
    const distinctWords = uniqueByWord(cards).length;
    const fillCards = uniqueByWord(cards).filter((c) => pickFillSentence(c, () => 0) !== null).length;
    const orderCards = cards.filter((c) => (c.examples ?? []).some((e) => isOrderable(clean(e)))).length;
    const wordsOk = distinctWords >= MIN_CARDS;
    return {
        pairs:
            pairableCards(cards).length >= MIN_CARDS
                ? { ok: true }
                : { ok: false, reason: "needs_meanings" },
        fill: !wordsOk
            ? { ok: false, reason: "needs_words" }
            : fillCards >= MIN_CARDS
              ? { ok: true }
              : { ok: false, reason: "needs_examples" },
        listen: wordsOk ? { ok: true } : { ok: false, reason: "needs_words" },
        order: orderCards >= MIN_CARDS ? { ok: true } : { ok: false, reason: "needs_examples" },
    };
}

export interface ResultLike {
    score: number;
    duration_ms: number;
}

/** ¿`next` supera a `prev`? Más aciertos; a igual aciertos, menos tiempo. */
export function isBetter(next: ResultLike, prev: ResultLike | undefined): boolean {
    if (!prev) return next.score > 0;
    if (next.score !== prev.score) return next.score > prev.score;
    return next.duration_ms < prev.duration_ms;
}
