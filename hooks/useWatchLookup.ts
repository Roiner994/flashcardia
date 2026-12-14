import { ApiError } from '@services/ApiClient';
import { DataService } from '@services/DataService';
import { DictionaryService, normalizeWord, WordDefinition } from '@services/DictionaryService';
import { useStore } from '@store/useStore';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AddState, LookupErrorCode, LookupPhase } from './useReader';

export interface WatchSelection {
    word: string;
    sentence: string;
    /** Phrasal verb o modismo de esa frase que contiene la palabra tocada (si hay). */
    phrase: string | null;
    /** Segundo del video donde se oyó/leyó (YouTube). */
    at?: number;
}

export interface WatchDeckChoice {
    /** null = mazo nuevo «Viendo: <título>». */
    deckId: string | null;
}

interface Options {
    /** Título de lo que se está viendo: nombra el mazo nuevo. */
    title: string;
    /** Enlace guardado en la tarjeta (YouTube: al segundo de la frase). */
    sourceUrl?: (sel: WatchSelection) => string | null;
}

const toErrorCode = (error: unknown): LookupErrorCode =>
    error instanceof ApiError && (error.code === 'daily_limit' || error.code === 'user_key_failed' || error.code === 'network' || error.code === 'not_logged_in') ? error.code : 'unknown';

/**
 * Pieza compartida del acompañante y de YouTube: ficha de una palabra (POST /api/define), oferta de guardar la frase
 * y guardado de la tarjeta con su contexto y su fuente en el mazo elegido (o uno nuevo «Viendo: <título>»).
 */
export function useWatchLookup({ title, sourceUrl }: Options) {
    const decks = useStore((s) => s.decks);
    const loadDecks = useStore((s) => s.loadDecks);

    const [deckId, setDeckId] = useState<string | null>(null);
    const [selection, setSelection] = useState<WatchSelection | null>(null);
    const [phase, setPhase] = useState<LookupPhase>('loading');
    const [definition, setDefinition] = useState<WordDefinition | null>(null);
    const [errorCode, setErrorCode] = useState<LookupErrorCode | null>(null);
    const [addState, setAddState] = useState<AddState>('idle');
    const [phraseState, setPhraseState] = useState<AddState>('idle');
    /** Lo guardado en esta sesión, para el resumen. */
    const [usedDeckId, setUsedDeckId] = useState<string | null>(null);
    const [saved, setSaved] = useState<{ text: string; sentence: string; meaning: string }[]>([]);

    const cache = useRef(new Map<string, WordDefinition>());
    const requestId = useRef(0);
    const ensured = useRef<string | null>(null);
    const busy = useRef(false);

    useEffect(() => {
        loadDecks().catch(() => undefined);
    }, [loadDecks]);

    useEffect(
        () => () => {
            Speech.stop();
        },
        [],
    );

    /** Mazo donde se guarda: el elegido o, la primera vez, uno nuevo «Viendo: <título>». */
    const ensureDeck = useCallback(async (): Promise<string> => {
        if (deckId) return deckId;
        if (ensured.current) return ensured.current;
        const name = `Viendo: ${title.trim() || 'mi serie'}`.slice(0, 80);
        const existing = useStore.getState().decks.find((d) => d.title === name);
        if (existing) {
            ensured.current = existing.id;
            return existing.id;
        }
        const deck = await DataService.createDeck(name);
        ensured.current = deck.id;
        loadDecks().catch(() => undefined);
        return deck.id;
    }, [deckId, loadDecks, title]);

    const defineOf = useCallback(async (text: string, sentence: string, id: number): Promise<WordDefinition | null> => {
        const key = `${normalizeWord(text)}|${sentence}`;
        const cached = cache.current.get(key);
        if (cached) return cached;
        const def = await DictionaryService.define(text, sentence);
        cache.current.set(key, def);
        return id === requestId.current ? def : null;
    }, []);

    const lookup = useCallback(
        async (sel: WatchSelection) => {
            const id = ++requestId.current;
            setDefinition(null);
            setErrorCode(null);
            setPhase('loading');
            try {
                const def = await defineOf(sel.word, sel.sentence, id);
                if (!def || id !== requestId.current) return;
                setDefinition(def);
                setPhase('ready');
            } catch (error) {
                if (id !== requestId.current) return;
                console.error('Failed to define word', error);
                setErrorCode(toErrorCode(error));
                setPhase('error');
            }
        },
        [defineOf],
    );

    const select = useCallback(
        (next: WatchSelection) => {
            setSelection(next);
            setAddState('idle');
            setPhraseState('idle');
            lookup(next);
        },
        [lookup],
    );

    const close = useCallback(() => {
        requestId.current += 1;
        Speech.stop();
        setSelection(null);
    }, []);

    const retry = useCallback(() => {
        if (selection) lookup(selection);
    }, [lookup, selection]);

    const saveCard = useCallback(
        async (def: WordDefinition, sel: WatchSelection, setState: (s: AddState) => void) => {
            if (busy.current) return;
            busy.current = true;
            setState('adding');
            try {
                const target = await ensureDeck();
                setUsedDeckId(target);
                // Ya está en el mazo (de otra sesión): no se duplica.
                if (DictionaryService.isInDeck(def.word, await DataService.getCards(target))) {
                    setState('added');
                    return;
                }
                await DataService.createCard(DictionaryService.buildCardData(target, def, { sentence: sel.sentence, sourceUrl: sourceUrl?.(sel) ?? null, title: title.trim() }));
                setSaved((prev) => [{ text: def.word, sentence: sel.sentence, meaning: def.spanish_meaning }, ...prev]);
                setState('added');
            } catch (error) {
                if (error instanceof ApiError && error.code === 'duplicate') {
                    setState('added');
                } else {
                    console.error('Failed to add card', error);
                    setState('error');
                }
            } finally {
                busy.current = false;
            }
        },
        [ensureDeck, sourceUrl, title],
    );

    const addWord = useCallback(() => {
        if (definition && selection) saveCard(definition, selection, setAddState);
    }, [definition, saveCard, selection]);

    /** Guarda el phrasal verb / modismo completo: pide su significado a la API con la misma frase como contexto. */
    const addPhrase = useCallback(async () => {
        if (!selection?.phrase || busy.current) return;
        setPhraseState('adding');
        try {
            const id = ++requestId.current;
            const def = await defineOf(selection.phrase, selection.sentence, id);
            if (!def) return;
            await saveCard({ ...def, word: selection.phrase }, selection, setPhraseState);
        } catch (error) {
            console.error('Failed to define phrase', error);
            setPhraseState('error');
        }
    }, [defineOf, saveCard, selection]);

    const speak = useCallback((text: string) => {
        Speech.stop();
        Speech.speak(text, { language: 'en-US', rate: 0.9 });
    }, []);

    return {
        decks,
        deckId,
        setDeckId,
        selection,
        select,
        close,
        phase,
        definition,
        errorCode,
        retry,
        addState,
        addWord,
        phraseState,
        addPhrase,
        speak,
        saved,
        usedDeckId,
    };
}
