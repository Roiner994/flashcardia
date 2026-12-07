import { bestScoreKey, PronunciationError, PronunciationResult, PronunciationService } from '@services/PronunciationService';
import { DataService } from '@services/DataService';
import { supabase } from '@lib/supabase';
import {
    AudioModule,
    AudioPlayer,
    createAudioPlayer,
    RecordingPresets,
    setAudioModeAsync,
    useAudioRecorder,
} from 'expo-audio';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useRef, useState } from 'react';

export const MAX_ITEMS = 10;
export const MAX_RECORD_MS = 15000;
const MIN_RECORD_MS = 400;

export interface PracticeItemData {
    key: string;
    cardId: string;
    text: string;
    isWord: boolean;
    phonetic: string | null;
    audioUrl: string | null;
}

export type PracticePhase = 'idle' | 'recording' | 'evaluating' | 'result' | 'error';
export type PracticeLoadState = 'loading' | 'ready' | 'no_session' | 'empty';
export type PracticeErrorCode =
    | 'permission'
    | 'recorder'
    | 'no_speech'
    | 'network'
    | 'daily_limit'
    | 'too_long'
    | 'not_logged_in'
    | 'unknown';

export interface ItemProgress {
    attempts: number;
    best: number;
}

export interface MissedWord {
    word: string;
    count: number;
}

export interface PracticeSummaryData {
    average: number;
    practiced: number;
    total: number;
    missedWords: MissedWord[];
}

const sortItems = (items: PracticeItemData[], best: Record<string, number>) =>
    items
        .map((item, index) => ({ item, index, score: best[bestScoreKey(item.cardId, item.text)] }))
        .sort((a, b) => {
            const aNew = a.score === undefined;
            const bNew = b.score === undefined;
            if (aNew !== bNew) return aNew ? -1 : 1;
            if (!aNew && !bNew && a.score !== b.score) return (a.score as number) - (b.score as number);
            return a.index - b.index;
        })
        .map((x) => x.item);

export function usePronunciationSession(deckId: string | undefined, cardId?: string) {
    const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

    const [loadState, setLoadState] = useState<PracticeLoadState>('loading');
    const [items, setItems] = useState<PracticeItemData[]>([]);
    const [index, setIndex] = useState(0);
    const [finished, setFinished] = useState(false);
    const [phase, setPhase] = useState<PracticePhase>('idle');
    const [elapsedMs, setElapsedMs] = useState(0);
    const [result, setResult] = useState<PronunciationResult | null>(null);
    const [errorCode, setErrorCode] = useState<PracticeErrorCode | null>(null);
    const [progress, setProgress] = useState<Record<string, ItemProgress>>({});
    const [missedCounts, setMissedCounts] = useState<Record<string, number>>({});
    const [reloadToken, setReloadToken] = useState(0);

    const mountedRef = useRef(true);
    const recordingRef = useRef(false);
    const startingRef = useRef(false);
    const pendingStopRef = useRef(false);
    const busyRef = useRef(false);
    const startedAtRef = useRef(0);
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const lastAudioRef = useRef<string | null>(null);
    const playerRef = useRef<AudioPlayer | null>(null);
    const itemRef = useRef<PracticeItemData | undefined>(undefined);

    const item = items[index];
    itemRef.current = item;

    // ---- Load items -------------------------------------------------
    useEffect(() => {
        if (!deckId) return;
        let cancelled = false;
        (async () => {
            setLoadState('loading');
            try {
                const { data: { session } } = await supabase.auth.getSession();
                if (cancelled) return;
                if (!session) {
                    setLoadState('no_session');
                    return;
                }
                const cards = await DataService.getCards(deckId);
                if (cancelled) return;
                const scoped = cardId ? cards.filter((c) => c.id === cardId) : cards;
                const seen = new Set<string>();
                const all: PracticeItemData[] = [];
                for (const card of scoped) {
                    const texts: { text: string; isWord: boolean }[] = [
                        { text: (card.front_word ?? '').trim(), isWord: true },
                        ...(card.examples ?? []).map((e) => ({ text: (e ?? '').trim(), isWord: false })),
                    ];
                    for (const { text, isWord } of texts) {
                        if (!text) continue;
                        const key = bestScoreKey(card.id, text);
                        if (seen.has(key)) continue;
                        seen.add(key);
                        all.push({
                            key,
                            cardId: card.id,
                            text,
                            isWord,
                            phonetic: isWord ? card.phonetic : null,
                            audioUrl: isWord && card.audio_source === 'recorded' ? card.audio_url : null,
                        });
                    }
                }
                if (all.length === 0) {
                    setItems([]);
                    setLoadState('empty');
                    return;
                }
                const best = await PronunciationService.getBestScores(scoped.map((c) => c.id));
                if (cancelled) return;
                setItems(sortItems(all, best).slice(0, MAX_ITEMS));
                setIndex(0);
                setProgress({});
                setMissedCounts({});
                setFinished(false);
                setPhase('idle');
                setResult(null);
                setErrorCode(null);
                setLoadState('ready');
            } catch (e) {
                console.warn('Could not load practice items', e);
                if (!cancelled) setLoadState('empty');
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [deckId, cardId, reloadToken]);

    // ---- Helpers ----------------------------------------------------
    const clearTimer = () => {
        if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
        }
    };

    const stopModel = useCallback(() => {
        Speech.stop();
        if (playerRef.current) {
            try {
                playerRef.current.pause();
                playerRef.current.remove();
            } catch {
                // already released
            }
            playerRef.current = null;
        }
    }, []);

    const fail = (code: PracticeErrorCode) => {
        if (!mountedRef.current) return;
        setErrorCode(code);
        setPhase('error');
    };

    const evaluate = useCallback(async (uri: string) => {
        const current = itemRef.current;
        if (!current || busyRef.current) return;
        busyRef.current = true;
        lastAudioRef.current = uri;
        setPhase('evaluating');
        try {
            const res = await PronunciationService.evaluate(uri, current.text, current.cardId);
            if (!mountedRef.current) return;
            setResult(res);
            setProgress((prev) => {
                const old = prev[current.key];
                return {
                    ...prev,
                    [current.key]: { attempts: (old?.attempts ?? 0) + 1, best: Math.max(old?.best ?? 0, res.score) },
                };
            });
            // Sin la puntuación pegada ("eat?" → "eat") para que el resumen cuente la palabra, no el signo.
            const missed = res.words
                .filter((w) => w.status === 'missed')
                .map((w) => w.text.toLowerCase().replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, ''))
                .filter(Boolean);
            if (missed.length > 0) {
                setMissedCounts((prev) => {
                    const next = { ...prev };
                    for (const w of missed) next[w] = (next[w] ?? 0) + 1;
                    return next;
                });
            }
            lastAudioRef.current = null;
            setPhase('result');
        } catch (e) {
            const code = e instanceof PronunciationError ? e.code : 'unknown';
            if (code !== 'network') lastAudioRef.current = null;
            fail(code);
        } finally {
            busyRef.current = false;
        }
    }, []);

    // ---- Recording --------------------------------------------------
    const stopRecording = useCallback(async () => {
        if (startingRef.current) {
            pendingStopRef.current = true;
            return;
        }
        if (!recordingRef.current) return;
        recordingRef.current = false;
        clearTimer();
        const duration = Date.now() - startedAtRef.current;
        let uri: string | null = null;
        try {
            await recorder.stop();
            uri = recorder.uri;
        } catch (e) {
            console.warn('Stop recording failed', e);
        }
        setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
        if (!mountedRef.current) return;
        if (!uri) {
            fail('recorder');
            return;
        }
        if (duration < MIN_RECORD_MS) {
            fail('no_speech');
            return;
        }
        await evaluate(uri);
    }, [recorder, evaluate]);

    const startRecording = useCallback(async () => {
        if (recordingRef.current || startingRef.current || busyRef.current) return;
        if (!itemRef.current) return;
        startingRef.current = true;
        pendingStopRef.current = false;
        stopModel();
        try {
            const perm = await AudioModule.requestRecordingPermissionsAsync();
            if (!mountedRef.current) return;
            if (!perm.granted) {
                fail('permission');
                return;
            }
            await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
            await recorder.prepareToRecordAsync();
            if (!mountedRef.current) return;
            recorder.record();
            recordingRef.current = true;
            startedAtRef.current = Date.now();
            setElapsedMs(0);
            setResult(null);
            setErrorCode(null);
            setPhase('recording');
            timerRef.current = setInterval(() => {
                const ms = Date.now() - startedAtRef.current;
                if (ms >= MAX_RECORD_MS) {
                    setElapsedMs(MAX_RECORD_MS);
                    stopRecording();
                } else {
                    setElapsedMs(ms);
                }
            }, 200);
        } catch (e) {
            console.warn('Start recording failed', e);
            const name = e instanceof Error ? `${e.name} ${e.message}` : '';
            fail(/NotAllowed|Permission|denied/i.test(name) ? 'permission' : 'recorder');
        } finally {
            startingRef.current = false;
        }
        if (pendingStopRef.current && recordingRef.current) {
            pendingStopRef.current = false;
            stopRecording();
        }
    }, [recorder, stopModel, stopRecording]);

    // ---- Model audio ------------------------------------------------
    const listen = useCallback((slow: boolean) => {
        const current = itemRef.current;
        if (!current || recordingRef.current) return;
        stopModel();
        if (!slow && current.audioUrl) {
            try {
                const player = createAudioPlayer({ uri: current.audioUrl });
                playerRef.current = player;
                player.play();
                return;
            } catch (e) {
                console.warn('Recorded audio failed, using TTS', e);
            }
        }
        Speech.speak(current.text, { language: 'en-US', rate: slow ? 0.5 : 0.9 });
    }, [stopModel]);

    // ---- Navigation -------------------------------------------------
    const resetItemState = () => {
        setPhase('idle');
        setResult(null);
        setErrorCode(null);
        setElapsedMs(0);
        lastAudioRef.current = null;
    };

    const retry = useCallback(() => {
        if (busyRef.current || recordingRef.current) return;
        stopModel();
        resetItemState();
    }, [stopModel]);

    const resend = useCallback(() => {
        const uri = lastAudioRef.current;
        if (uri) evaluate(uri);
        else retry();
    }, [evaluate, retry]);

    const next = useCallback(() => {
        if (busyRef.current || recordingRef.current) return;
        stopModel();
        resetItemState();
        if (index + 1 >= items.length) setFinished(true);
        else setIndex(index + 1);
    }, [index, items.length, stopModel]);

    const practiceAgain = useCallback(() => {
        stopModel();
        const weak = items
            .filter((it) => (progress[it.key]?.best ?? 0) < 100)
            .sort((a, b) => (progress[a.key]?.best ?? -1) - (progress[b.key]?.best ?? -1));
        setItems(weak.length > 0 ? weak : items);
        setIndex(0);
        setProgress({});
        setMissedCounts({});
        resetItemState();
        setFinished(false);
    }, [items, progress, stopModel]);

    const reload = useCallback(() => setReloadToken((n) => n + 1), []);

    // ---- Cleanup ----------------------------------------------------
    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
            clearTimer();
            Speech.stop();
            if (playerRef.current) {
                try {
                    playerRef.current.remove();
                } catch {
                    // already released
                }
                playerRef.current = null;
            }
            if (recordingRef.current) {
                recordingRef.current = false;
                recorder.stop().catch(() => {});
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // ---- Summary ----------------------------------------------------
    const practicedEntries = Object.values(progress);
    const summary: PracticeSummaryData = {
        average:
            practicedEntries.length > 0
                ? Math.round(practicedEntries.reduce((s, p) => s + p.best, 0) / practicedEntries.length)
                : 0,
        practiced: practicedEntries.length,
        total: items.length,
        missedWords: Object.entries(missedCounts)
            .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
            .slice(0, 5)
            .map(([word, count]) => ({ word, count })),
    };

    return {
        loadState,
        item,
        index,
        total: items.length,
        finished,
        phase,
        elapsedMs,
        result,
        errorCode,
        summary,
        startRecording,
        stopRecording,
        listen,
        retry,
        resend,
        next,
        practiceAgain,
        reload,
        canResend: errorCode === 'network' && lastAudioRef.current !== null,
        isLast: index + 1 >= items.length,
    };
}
