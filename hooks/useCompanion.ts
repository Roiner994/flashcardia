import { CompanionService, TranscribeError } from '@services/CompanionService';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useCallback, useEffect, useRef, useState } from 'react';

export type CompanionMode = 'device' | 'precise';
export type CompanionStatus = 'idle' | 'starting' | 'listening' | 'error';
/** Cada uno tiene su mensaje y su «qué hacer» en i18n (`watch.errors.<código>`). */
export type CompanionError = 'unsupported' | 'denied' | 'service' | 'network' | 'recorder' | 'daily_limit' | 'not_logged_in' | 'unknown';

export interface Heard {
    id: number;
    text: string;
    at: number;
}

const KEEP_AWAKE_TAG = 'flashcardia-companion';
const MAX_HEARD = 50;
const CHUNK_MS = 12000;
const MAX_QUICK_FAILS = 5;

/**
 * El teléfono (o el navegador) escucha lo que suena en la TV y guarda las últimas frases.
 * 'device': reconocimiento del aparato, en vivo y gratis. 'precise': tramos de 12 s a Whisper (cuenta en el tope diario).
 * El audio no se guarda en ningún caso.
 */
export function useCompanion() {
    const [status, setStatus] = useState<CompanionStatus>('idle');
    const [error, setError] = useState<CompanionError | null>(null);
    const [mode, setMode] = useState<CompanionMode>('device');
    const [heard, setHeard] = useState<Heard[]>([]);
    const [interim, setInterim] = useState('');
    const [busyChunks, setBusyChunks] = useState(0);

    const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
    const active = useRef(false);
    const modeRef = useRef<CompanionMode>('device');
    const idRef = useRef(0);
    const quickFails = useRef(0);
    const startedAt = useRef(0);
    const chunkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const restartTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const push = useCallback((text: string) => {
        const clean = text.replace(/\s+/g, ' ').trim();
        if (!clean) return;
        setHeard((prev) => [...prev, { id: ++idRef.current, text: clean, at: Date.now() }].slice(-MAX_HEARD));
    }, []);

    const fail = useCallback((code: CompanionError) => {
        active.current = false;
        if (chunkTimer.current) clearTimeout(chunkTimer.current);
        if (restartTimer.current) clearTimeout(restartTimer.current);
        deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => undefined);
        setInterim('');
        setError(code);
        setStatus('error');
    }, []);

    const startDevice = useCallback(() => {
        startedAt.current = Date.now();
        ExpoSpeechRecognitionModule.start({
            lang: 'en-US',
            interimResults: true,
            continuous: true,
            maxAlternatives: 1,
            requiresOnDeviceRecognition: false,
            addsPunctuation: true,
        });
    }, []);

    useSpeechRecognitionEvent('start', () => {
        if (active.current && modeRef.current === 'device') setStatus('listening');
    });

    useSpeechRecognitionEvent('result', (event) => {
        if (!active.current || modeRef.current !== 'device') return;
        const result = event.results?.[0];
        if (!result) return;
        quickFails.current = 0;
        if (event.isFinal) {
            setInterim('');
            push(result.transcript || '');
        } else {
            setInterim(result.transcript || '');
        }
    });

    useSpeechRecognitionEvent('error', (event) => {
        if (!active.current || modeRef.current !== 'device') return;
        const code = String(event.error);
        if (code === 'no-speech' || code === 'aborted') return; // silencio: el `end` reinicia
        if (code === 'not-allowed') return fail('denied');
        if (code === 'service-not-allowed' || code === 'language-not-supported') return fail('service');
        if (code === 'network') return fail('network');
        if (code === 'audio-capture') return fail('denied');
        fail('unknown');
    });

    // El navegador y el teléfono cortan la escucha tras un silencio: mientras el usuario no pare, se vuelve a abrir.
    useSpeechRecognitionEvent('end', () => {
        if (!active.current || modeRef.current !== 'device') return;
        if (Date.now() - startedAt.current < 1500) {
            quickFails.current += 1;
            if (quickFails.current >= MAX_QUICK_FAILS) return fail('service');
        }
        const final = interim;
        if (final) push(final);
        setInterim('');
        restartTimer.current = setTimeout(() => {
            if (active.current && modeRef.current === 'device') {
                try {
                    startDevice();
                } catch {
                    fail('service');
                }
            }
        }, 250);
    });

    const recordChunk = useCallback(async () => {
        if (!active.current || modeRef.current !== 'precise') return;
        try {
            await recorder.prepareToRecordAsync();
            recorder.record();
            setStatus('listening');
        } catch (e) {
            console.warn('chunk start failed', e);
            return fail('recorder');
        }
        chunkTimer.current = setTimeout(async () => {
            let uri: string | null = null;
            try {
                await recorder.stop();
                uri = recorder.uri;
            } catch (e) {
                console.warn('chunk stop failed', e);
            }
            // El siguiente tramo arranca ya; el anterior se transcribe aparte para no dejar huecos.
            if (active.current) recordChunk();
            if (!uri) return;
            setBusyChunks((n) => n + 1);
            try {
                push(await CompanionService.transcribe(uri));
            } catch (e) {
                if (e instanceof TranscribeError) {
                    if (e.code === 'daily_limit') fail('daily_limit');
                    else if (e.code === 'not_logged_in') fail('not_logged_in');
                    else if (e.code === 'network') fail('network');
                    // no_speech / too_long / unknown: se ignora ese tramo
                }
            } finally {
                setBusyChunks((n) => Math.max(0, n - 1));
            }
        }, CHUNK_MS);
    }, [fail, push, recorder]);

    const start = useCallback(
        async (nextMode: CompanionMode = 'device') => {
            if (active.current) return;
            modeRef.current = nextMode;
            setMode(nextMode);
            setError(null);
            setStatus('starting');
            quickFails.current = 0;
            try {
                if (nextMode === 'device') {
                    if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) return fail('unsupported');
                    const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
                    if (!perm.granted) return fail('denied');
                } else {
                    const perm = await AudioModule.requestRecordingPermissionsAsync();
                    if (!perm.granted) return fail('denied');
                    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
                }
                active.current = true;
                activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => undefined);
                if (nextMode === 'device') startDevice();
                else recordChunk();
            } catch (e) {
                console.warn('companion start failed', e);
                fail(nextMode === 'precise' ? 'recorder' : 'unsupported');
            }
        },
        [fail, recordChunk, startDevice],
    );

    const stop = useCallback(async () => {
        const wasActive = active.current;
        active.current = false;
        if (chunkTimer.current) clearTimeout(chunkTimer.current);
        if (restartTimer.current) clearTimeout(restartTimer.current);
        if (wasActive) {
            try {
                if (modeRef.current === 'device') ExpoSpeechRecognitionModule.abort();
                else await recorder.stop();
            } catch {
                // ya estaba parado
            }
        }
        deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => undefined);
        setInterim('');
        setStatus('idle');
    }, [recorder]);

    /** Cambia de modo sin perder lo oído. */
    const switchMode = useCallback(
        async (next: CompanionMode) => {
            if (next === modeRef.current && active.current) return;
            await stop();
            await start(next);
        },
        [start, stop],
    );

    const clearError = useCallback(() => {
        setError(null);
        setStatus('idle');
    }, []);

    useEffect(
        () => () => {
            active.current = false;
            if (chunkTimer.current) clearTimeout(chunkTimer.current);
            if (restartTimer.current) clearTimeout(restartTimer.current);
            deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => undefined);
            try {
                ExpoSpeechRecognitionModule.abort();
            } catch {
                // nada que cerrar
            }
        },
        [],
    );

    return { status, error, mode, heard, interim, busyChunks, start, stop, switchMode, clearError, isActive: status === 'listening' || status === 'starting' };
}
