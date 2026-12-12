import { ApiError } from '@services/ApiClient';
import { DataService } from '@services/DataService';
import { DictionaryService, normalizeWord, WordDefinition } from '@services/DictionaryService';
import { matchesWordSet, splitParagraphs } from '@services/ReadingService';
import { Reading, ReadingsRepo } from '@services/ReadingsRepo';
import { useStore } from '@store/useStore';
import { Card } from '@types';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type ReaderLoadState = 'loading' | 'ready' | 'not_found' | 'error';
export type LookupPhase = 'loading' | 'ready' | 'error';
export type LookupErrorCode = 'daily_limit' | 'user_key_failed' | 'network' | 'not_logged_in' | 'unknown';
export type AddState = 'idle' | 'adding' | 'added' | 'error';

export interface Selection {
    /** Identifica la palabra tocada: `${párrafo}:${posición}`. */
    key: string;
    word: string;
    sentence: string;
}

const toErrorCode = (error: unknown): LookupErrorCode => {
    if (error instanceof ApiError) {
        if (error.code === 'daily_limit' || error.code === 'user_key_failed' || error.code === 'network' || error.code === 'not_logged_in') return error.code;
    }
    return 'unknown';
};

export function useReader(readingId: string) {
    const decks = useStore((s) => s.decks);
    const loadDecks = useStore((s) => s.loadDecks);
    const addCard = useStore((s) => s.addCard);

    const [loadState, setLoadState] = useState<ReaderLoadState>('loading');
    const [reading, setReading] = useState<Reading | null>(null);
    const [cardFronts, setCardFronts] = useState<{ front_word: string }[]>([]);
    const [pickedDeckId, setPickedDeckId] = useState<string | null>(null);

    const [selection, setSelection] = useState<Selection | null>(null);
    const [lookupPhase, setLookupPhase] = useState<LookupPhase>('loading');
    const [definition, setDefinition] = useState<WordDefinition | null>(null);
    const [lookupError, setLookupError] = useState<LookupErrorCode | null>(null);
    const [addState, setAddState] = useState<AddState>('idle');

    const [listening, setListening] = useState(false);
    const [slow, setSlow] = useState(false);

    const cache = useRef(new Map<string, WordDefinition>());
    const requestId = useRef(0);
    const adding = useRef(false);
    const speakRun = useRef(0);
    const slowRef = useRef(false);

    const deckId = reading?.deck_id ?? pickedDeckId;

    const load = useCallback(async () => {
        setLoadState('loading');
        try {
            const found = await ReadingsRepo.get(readingId);
            if (!found) {
                setLoadState('not_found');
                return;
            }
            setReading(found);
            setLoadState('ready');
        } catch (error) {
            console.error('Failed to load reading', error);
            setLoadState('error');
        }
    }, [readingId]);

    useEffect(() => {
        load();
    }, [load]);

    // Tarjetas del mazo: para resaltar y evitar duplicados.
    useEffect(() => {
        if (!deckId) {
            setCardFronts([]);
            return;
        }
        let cancelled = false;
        DataService.getCards(deckId)
            .then((cards: Card[]) => {
                if (!cancelled) setCardFronts(cards.map((c) => ({ front_word: c.front_word })));
            })
            .catch((error) => console.error('Failed to load deck cards', error));
        return () => {
            cancelled = true;
        };
    }, [deckId]);

    // Sin mazo propio, hay que dejar elegir uno.
    useEffect(() => {
        if (reading && !reading.deck_id && decks.length === 0) loadDecks().catch(() => undefined);
    }, [reading, decks.length, loadDecks]);

    useEffect(
        () => () => {
            speakRun.current += 1;
            Speech.stop();
        },
        [],
    );

    const paragraphs = useMemo(() => (reading ? splitParagraphs(reading.body) : []), [reading]);

    const highlightSet = useMemo(() => {
        const set = new Set<string>();
        reading?.words.forEach((w) => set.add(normalizeWord(w)));
        cardFronts.forEach((c) => set.add(normalizeWord(c.front_word)));
        return set;
    }, [reading, cardFronts]);

    // Entradas de varias palabras («boarding pass»): el texto se compara palabra a palabra, así que van aparte.
    // `bold` marca las que son palabras de la lectura (igual que las de una sola palabra).
    const highlightPhrases = useMemo(() => {
        const entries = [
            ...(reading?.words ?? []).map((text) => ({ text, bold: true })),
            ...cardFronts.map((c) => ({ text: c.front_word, bold: false })),
        ];
        const seen = new Set<string>();
        const phrases: { parts: string[]; bold: boolean }[] = [];
        for (const entry of entries) {
            const parts = entry.text.trim().split(/\s+/).map(normalizeWord).filter(Boolean);
            const key = parts.join(' ');
            if (parts.length < 2 || seen.has(key)) continue;
            seen.add(key);
            phrases.push({ parts, bold: entry.bold });
        }
        return phrases;
    }, [reading, cardFronts]);

    const readingWordSet = useMemo(() => new Set((reading?.words ?? []).map(normalizeWord)), [reading]);

    const isHighlighted = useCallback((word: string) => matchesWordSet(word, highlightSet), [highlightSet]);
    const isReadingWord = useCallback((word: string) => matchesWordSet(word, readingWordSet), [readingWordSet]);

    const lookup = useCallback(async (sel: Selection) => {
        const cacheKey = `${normalizeWord(sel.word)}|${sel.sentence}`;
        const cached = cache.current.get(cacheKey);
        if (cached) {
            setDefinition(cached);
            setLookupPhase('ready');
            return;
        }
        const id = ++requestId.current;
        setDefinition(null);
        setLookupError(null);
        setLookupPhase('loading');
        try {
            const def = await DictionaryService.define(sel.word, sel.sentence);
            cache.current.set(cacheKey, def);
            if (id !== requestId.current) return;
            setDefinition(def);
            setLookupPhase('ready');
        } catch (error) {
            if (id !== requestId.current) return;
            console.error('Failed to define word', error);
            setLookupError(toErrorCode(error));
            setLookupPhase('error');
        }
    }, []);

    const selectWord = useCallback(
        (next: Selection) => {
            setSelection(next);
            setAddState('idle');
            lookup(next);
        },
        [lookup],
    );

    const closeSheet = useCallback(() => {
        requestId.current += 1;
        Speech.stop();
        setSelection(null);
    }, []);

    const retryLookup = useCallback(() => {
        if (selection) lookup(selection);
    }, [lookup, selection]);

    // También cuenta lo que se tocó: una frase del mazo («boarding pass») puede volver del diccionario con otra forma.
    const inDeck =
        !!definition &&
        (DictionaryService.isInDeck(definition.word, cardFronts) ||
            (!!selection && DictionaryService.isInDeck(selection.word, cardFronts)));

    const addToDeck = useCallback(async () => {
        if (!definition || !deckId || adding.current) return;
        if (DictionaryService.isInDeck(definition.word, cardFronts)) return;
        if (selection && DictionaryService.isInDeck(selection.word, cardFronts)) return;
        adding.current = true;
        setAddState('adding');
        try {
            await addCard(DictionaryService.buildCardData(deckId, definition));
            setCardFronts((prev) => [{ front_word: definition.word }, ...prev]);
            setAddState('added');
        } catch (error) {
            console.error('Failed to add card', error);
            setAddState('error');
        } finally {
            adding.current = false;
        }
    }, [addCard, cardFronts, deckId, definition, selection]);

    const speakWord = useCallback((word: string) => {
        speakRun.current += 1;
        setListening(false);
        Speech.stop();
        Speech.speak(word, { language: 'en-US', rate: 0.9 });
    }, []);

    const stopListening = useCallback(() => {
        speakRun.current += 1;
        Speech.stop();
        setListening(false);
    }, []);

    const toggleListen = useCallback(() => {
        if (listening) {
            stopListening();
            return;
        }
        const run = ++speakRun.current;
        Speech.stop();
        setListening(true);
        const speakAt = (index: number) => {
            if (run !== speakRun.current) return;
            if (index >= paragraphs.length) {
                setListening(false);
                return;
            }
            Speech.speak(paragraphs[index], {
                language: 'en-US',
                rate: slowRef.current ? 0.5 : 0.9,
                onDone: () => speakAt(index + 1),
                onError: () => {
                    if (run === speakRun.current) setListening(false);
                },
            });
        };
        speakAt(0);
    }, [listening, paragraphs, stopListening]);

    const toggleSlow = useCallback(() => {
        slowRef.current = !slowRef.current;
        setSlow(slowRef.current);
    }, []);

    return {
        loadState,
        reading,
        paragraphs,
        reload: load,
        isHighlighted,
        highlightPhrases,
        isReadingWord,
        selection,
        selectWord,
        closeSheet,
        lookupPhase,
        definition,
        lookupError,
        retryLookup,
        inDeck,
        addState,
        addToDeck,
        speakWord,
        listening,
        toggleListen,
        slow,
        toggleSlow,
        decks,
        deckId,
        needsDeckPick: !!reading && !reading.deck_id,
        pickedDeckId,
        pickDeck: setPickedDeckId,
    };
}
