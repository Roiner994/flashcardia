import { getSession } from '@lib/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiError } from '@services/ApiClient';
import { DataService } from '@services/DataService';
import { ReadingService } from '@services/ReadingService';
import { Reading, ReadingLevel, ReadingsRepo } from '@services/ReadingsRepo';
import { useStore } from '@store/useStore';
import { Card } from '@types';
import { useCallback, useEffect, useRef, useState } from 'react';

export const MAX_WORDS = 10;
export const MIN_PASTE = 20;
export const MAX_PASTE = 6000;
export const MAX_TOPIC = 80;
export const LEVELS: ReadingLevel[] = ['A2', 'B1', 'B2'];
const LEVEL_KEY = 'reading:lastLevel';

export type ListLoadState = 'loading' | 'ready' | 'no_session' | 'error';
export type CreateErrorCode = 'daily_limit' | 'user_key_failed' | 'network' | 'not_logged_in' | 'unknown';
export type CreatePhase = 'idle' | 'creating' | 'error';

const toErrorCode = (error: unknown): CreateErrorCode => {
    if (error instanceof ApiError) {
        if (error.code === 'daily_limit' || error.code === 'user_key_failed' || error.code === 'network' || error.code === 'not_logged_in') return error.code;
    }
    return 'unknown';
};

/** Primero las tarjetas nuevas y en aprendizaje, luego el resto. */
export const pickWords = (cards: Card[], max = MAX_WORDS): string[] => {
    const fresh = cards.filter((c) => c.status === 'new' || c.status === 'learning');
    const rest = cards.filter((c) => !(c.status === 'new' || c.status === 'learning'));
    return [...fresh, ...rest]
        .map((c) => c.front_word.trim())
        .filter(Boolean)
        .slice(0, max);
};

const titleFromText = (text: string) => {
    const words = text.trim().split(/\s+/).slice(0, 6).join(' ');
    return words.replace(/[.,;:!?-]+$/, '');
};

export function useReadingList(deckId: string) {
    const decks = useStore((s) => s.decks);
    const loadDecks = useStore((s) => s.loadDecks);
    const deck = decks.find((d) => d.id === deckId);

    const [loadState, setLoadState] = useState<ListLoadState>('loading');
    const [readings, setReadings] = useState<Reading[]>([]);
    const [cards, setCards] = useState<Card[]>([]);
    const [level, setLevelState] = useState<ReadingLevel>('B1');
    const [phase, setPhase] = useState<CreatePhase>('idle');
    const [errorCode, setErrorCode] = useState<CreateErrorCode | null>(null);
    const [saveFailed, setSaveFailed] = useState(false);
    const [pendingDelete, setPendingDelete] = useState<string | null>(null);
    const [deleteFailed, setDeleteFailed] = useState(false);
    const busy = useRef(false);
    const lastAction = useRef<(() => Promise<void>) | null>(null);

    const load = useCallback(async () => {
        setLoadState('loading');
        try {
            const session = await getSession();
            if (!session) {
                setLoadState('no_session');
                return;
            }
            const [list, deckCards] = await Promise.all([ReadingsRepo.list(deckId), DataService.getCards(deckId)]);
            setReadings(list);
            setCards(deckCards);
            setLoadState('ready');
        } catch (error) {
            console.error('Failed to load readings', error);
            setLoadState('error');
        }
    }, [deckId]);

    useEffect(() => {
        load();
    }, [load]);

    useEffect(() => {
        if (decks.length === 0) loadDecks().catch(() => undefined);
    }, [decks.length, loadDecks]);

    useEffect(() => {
        AsyncStorage.getItem(LEVEL_KEY)
            .then((saved) => {
                if (saved && (LEVELS as string[]).includes(saved)) setLevelState(saved as ReadingLevel);
            })
            .catch(() => undefined);
    }, []);

    const setLevel = useCallback((next: ReadingLevel) => {
        setLevelState(next);
        AsyncStorage.setItem(LEVEL_KEY, next).catch(() => undefined);
    }, []);

    /** Corre una acción de creación una sola vez a la vez y la guarda para reintentar. */
    const run = useCallback(async (action: () => Promise<string>, onOpen: (id: string) => void) => {
        if (busy.current) return;
        const attempt = async () => {
            busy.current = true;
            setPhase('creating');
            setErrorCode(null);
            setSaveFailed(false);
            try {
                const id = await action();
                setPhase('idle');
                onOpen(id);
            } catch (error) {
                console.error('Failed to create reading', error);
                if (error instanceof ApiError) {
                    setErrorCode(toErrorCode(error));
                } else {
                    setSaveFailed(true);
                }
                setPhase('error');
            } finally {
                busy.current = false;
            }
        };
        lastAction.current = attempt;
        await attempt();
    }, []);

    const generate = useCallback(
        (topic: string, onOpen: (id: string) => void) =>
            run(async () => {
                const words = pickWords(cards);
                if (words.length === 0) throw new Error('no_cards');
                const result = await ReadingService.generate(words, level, topic);
                if (!result.text.trim()) throw new ApiError('unknown');
                const saved = await ReadingsRepo.save({
                    deck_id: deckId,
                    source: 'generated',
                    level,
                    title: result.title.trim() || titleFromText(result.text),
                    body: result.text,
                    words: result.used_words,
                    questions: result.questions,
                });
                return saved.id;
            }, onOpen),
        [cards, deckId, level, run],
    );

    const paste = useCallback(
        (title: string, body: string, onOpen: (id: string) => void) =>
            run(async () => {
                const clean = body.trim();
                const saved = await ReadingsRepo.save({
                    deck_id: deckId,
                    source: 'pasted',
                    title: title.trim() || titleFromText(clean),
                    body: clean,
                });
                return saved.id;
            }, onOpen),
        [deckId, run],
    );

    const retryCreate = useCallback(() => {
        lastAction.current?.();
    }, []);

    const dismissError = useCallback(() => {
        setPhase('idle');
        setErrorCode(null);
        setSaveFailed(false);
    }, []);

    const askDelete = useCallback((id: string | null) => {
        setPendingDelete(id);
        setDeleteFailed(false);
    }, []);

    const confirmDelete = useCallback(async () => {
        if (!pendingDelete) return;
        const id = pendingDelete;
        try {
            await ReadingsRepo.remove(id);
            setReadings((prev) => prev.filter((r) => r.id !== id));
            setPendingDelete(null);
        } catch (error) {
            console.error('Failed to delete reading', error);
            setDeleteFailed(true);
        }
    }, [pendingDelete]);

    return {
        deckTitle: deck?.title ?? '',
        loadState,
        readings,
        cardCount: cards.length,
        wordsToUse: Math.min(MAX_WORDS, cards.length),
        level,
        setLevel,
        phase,
        errorCode,
        saveFailed,
        generate,
        paste,
        retryCreate,
        dismissError,
        pendingDelete,
        deleteFailed,
        askDelete,
        confirmDelete,
        reload: load,
    };
}
