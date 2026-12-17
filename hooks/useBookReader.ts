import { ApiError } from '@services/ApiClient';
import { BookChapter, BookDetail, BooksService } from '@services/BooksService';
import { DataService } from '@services/DataService';
import { DictionaryService, normalizeWord, WordDefinition } from '@services/DictionaryService';
import { matchesWordSet, splitParagraphs } from '@services/ReadingService';
import { useStore } from '@store/useStore';
import { Card } from '@types';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AddState, LookupErrorCode, LookupPhase, Selection } from './useReader';

export type BookLoadState = 'loading' | 'ready' | 'not_found' | 'not_logged_in' | 'error';

const toErrorCode = (error: unknown): LookupErrorCode => {
    if (error instanceof ApiError) {
        if (error.code === 'daily_limit' || error.code === 'user_key_failed' || error.code === 'network' || error.code === 'not_logged_in') return error.code;
    }
    return 'unknown';
};

const SAVE_EVERY_MS = 5000;

/**
 * Lector de un capítulo de libro. Reutiliza la ficha de palabra y el texto tocable de Lecturas
 * (copia lo necesario de useReader/useWatchLookup para no tocar Lecturas):
 * - consulta de la palabra (POST /api/define) y escucha del capítulo;
 * - mazo elegido por libro (la primera vez pregunta; después, directo) y tarjeta con la frase del libro;
 * - progreso: capítulo + posición, al abrir, cada 5 s si cambió y al salir.
 */
export function useBookReader(bookId: string, chapterIdx: number) {
    const decks = useStore((s) => s.decks);
    const loadDecks = useStore((s) => s.loadDecks);
    const addCard = useStore((s) => s.addCard);

    const [loadState, setLoadState] = useState<BookLoadState>('loading');
    const [book, setBook] = useState<BookDetail | null>(null);
    const [chapter, setChapter] = useState<BookChapter | null>(null);
    const [initialPosition, setInitialPosition] = useState(0);
    const [deckId, setDeckId] = useState<string | null>(null);
    const [cardFronts, setCardFronts] = useState<{ front_word: string }[]>([]);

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
    const position = useRef(0);
    const saved = useRef(0);

    const load = useCallback(async () => {
        setLoadState('loading');
        try {
            const [found, chap] = await Promise.all([BooksService.get(bookId), BooksService.chapter(bookId, chapterIdx)]);
            const start = found.progress && found.progress.chapter_idx === chapterIdx ? found.progress.position : 0;
            position.current = start;
            saved.current = start;
            setInitialPosition(start);
            setBook(found);
            setChapter(chap);
            setDeckId((current) => found.deck?.id ?? current);
            setLoadState('ready');
            // Abrir el capítulo ya cuenta como avance (la posición guardada se conserva).
            BooksService.saveProgress(bookId, chapterIdx, start).catch((error) => console.error('Failed to save progress', error));
        } catch (error) {
            if (error instanceof ApiError && error.code === 'not_logged_in') setLoadState('not_logged_in');
            else if (error instanceof ApiError && error.code === 'not_found') setLoadState('not_found');
            else {
                console.error('Failed to load chapter', error);
                setLoadState('error');
            }
        }
    }, [bookId, chapterIdx]);

    useEffect(() => {
        speakRun.current += 1;
        Speech.stop();
        setListening(false);
        setSelection(null);
        load();
    }, [load]);

    // Progreso: cada 5 s si cambió, y al salir o cambiar de capítulo.
    useEffect(() => {
        if (loadState !== 'ready') return;
        const flush = () => {
            if (Math.abs(position.current - saved.current) < 0.005) return;
            saved.current = position.current;
            BooksService.saveProgress(bookId, chapterIdx, position.current).catch((error) => console.error('Failed to save progress', error));
        };
        const timer = setInterval(flush, SAVE_EVERY_MS);
        return () => {
            clearInterval(timer);
            flush();
        };
    }, [bookId, chapterIdx, loadState]);

    useEffect(() => {
        loadDecks().catch(() => undefined);
    }, [loadDecks]);

    // Tarjetas del mazo del libro: para resaltar y evitar duplicados.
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

    useEffect(
        () => () => {
            speakRun.current += 1;
            Speech.stop();
        },
        [],
    );

    const paragraphs = useMemo(() => (chapter ? splitParagraphs(chapter.body) : []), [chapter]);

    const highlightSet = useMemo(() => new Set(cardFronts.map((c) => normalizeWord(c.front_word))), [cardFronts]);

    // Entradas de varias palabras («boarding pass»): se comparan palabra a palabra, así que van aparte.
    const highlightPhrases = useMemo(() => {
        const seen = new Set<string>();
        const phrases: { parts: string[]; bold: boolean }[] = [];
        for (const card of cardFronts) {
            const parts = card.front_word.trim().split(/\s+/).map(normalizeWord).filter(Boolean);
            const key = parts.join(' ');
            if (parts.length < 2 || seen.has(key)) continue;
            seen.add(key);
            phrases.push({ parts, bold: false });
        }
        return phrases;
    }, [cardFronts]);

    const isHighlighted = useCallback((word: string) => matchesWordSet(word, highlightSet), [highlightSet]);
    const isReadingWord = useCallback(() => false, []);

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

    const inDeck =
        !!definition &&
        (DictionaryService.isInDeck(definition.word, cardFronts) || (!!selection && DictionaryService.isInDeck(selection.word, cardFronts)));

    /** Elige un mazo existente para este libro y lo recuerda en la API. */
    const pickDeck = useCallback(
        async (id: string) => {
            setDeckId(id);
            try {
                const out = await BooksService.setDeck(bookId, id);
                setBook((b) => (b ? { ...b, deck: out.deck } : b));
            } catch (error) {
                console.error('Failed to remember book deck', error);
            }
        },
        [bookId],
    );

    /** Mazo nuevo «Libro: <título>» (o el que ya tenga ese nombre). */
    const pickNewDeck = useCallback(async () => {
        if (!book) return;
        const name = `Libro: ${book.title}`.slice(0, 80);
        const existing = useStore.getState().decks.find((d) => d.title === name);
        const deck = existing ?? (await DataService.createDeck(name));
        loadDecks().catch(() => undefined);
        await pickDeck(deck.id);
    }, [book, loadDecks, pickDeck]);

    const addToDeck = useCallback(async () => {
        if (!definition || !deckId || !selection || adding.current) return;
        if (DictionaryService.isInDeck(definition.word, cardFronts) || DictionaryService.isInDeck(selection.word, cardFronts)) return;
        adding.current = true;
        setAddState('adding');
        try {
            await addCard(DictionaryService.buildCardData(deckId, definition, { sentence: selection.sentence }));
            setCardFronts((prev) => [{ front_word: definition.word }, ...prev]);
            setAddState('added');
        } catch (error) {
            if (error instanceof ApiError && error.code === 'duplicate') {
                setAddState('added');
            } else {
                console.error('Failed to add card', error);
                setAddState('error');
            }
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

    /** La pantalla avisa del desplazamiento; se guarda la fracción 0–1 del capítulo. */
    const reportScroll = useCallback((offsetY: number, contentHeight: number, viewHeight: number) => {
        const room = contentHeight - viewHeight;
        position.current = room > 0 ? Math.min(1, Math.max(0, offsetY / room)) : 0;
    }, []);

    return {
        loadState,
        book,
        chapter,
        paragraphs,
        reload: load,
        initialPosition,
        reportScroll,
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
        needsDeckPick: !deckId,
        pickDeck,
        pickNewDeck,
    };
}
