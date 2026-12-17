import type { useCompanion } from '@hooks/useCompanion';
import { buildIndex, createClock, decideReengage, lineAt, locate, tokenize } from '@lib/subtitles';
import type { SubtitleFile, SubtitleLine, SyncClock } from '@lib/subtitles';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type SyncStatus = 'off' | 'searching' | 'synced' | 'clock' | 'paused';
export type SyncNote = null | 'no_session' | 'limit' | 'no_mic';

const TICK_MS = 250;
const LOST_MS = 30_000;
const SILENCE_MS = 20_000;
const WINDOW_MS = 15_000;

interface Options {
    companion: ReturnType<typeof useCompanion>;
    file: SubtitleFile | null;
    loggedIn: boolean | null;
}

/**
 * Une la escucha (que solo sirve para ubicarse) con el archivo de subtítulos: lo que se muestra es siempre texto del archivo.
 * Avanza por reloj y se corrige cada vez que lo oído calza (S-8, S-9, S-13, S-14).
 */
export function useSyncedSubtitles({ companion, file, loggedIn }: Options) {
    const [status, setStatus] = useState<SyncStatus>('off');
    const [note, setNote] = useState<SyncNote>(null);
    const [lineIndex, setLineIndex] = useState(-1);

    const lines: SubtitleLine[] = useMemo(() => file?.lines ?? [], [file]);
    const index = useMemo(() => (file ? buildIndex(file.lines) : null), [file]);
    const clock = useRef<SyncClock | null>(null);
    const running = useRef(false);
    const startedAt = useRef(0);
    const lastSyncAt = useRef(0);
    const lastBurstAt = useRef(0);
    const lastVoiceAt = useRef(0);
    const bursting = useRef(false);
    const limitHit = useRef(false);
    const lastLine = useRef(-1);
    const lastStatus = useRef<SyncStatus>('off');
    const lastHeardId = useRef(0);
    const loggedInRef = useRef(loggedIn);
    loggedInRef.current = loggedIn;
    const comp = useRef(companion);
    comp.current = companion;

    const newClock = useCallback(() => {
        const dur = lines.length ? lines[lines.length - 1].end : 1;
        clock.current = createClock({ durationSec: dur });
    }, [lines]);

    const burst = useCallback(async () => {
        if (bursting.current || limitHit.current) return;
        if (loggedInRef.current === false) return setNote('no_session');
        bursting.current = true;
        lastBurstAt.current = Date.now();
        try {
            const r = await comp.current.preciseBurst();
            if (r === 'daily_limit') {
                limitHit.current = true;
                setNote('limit');
            } else if (r === 'not_logged_in') setNote('no_session');
        } finally {
            bursting.current = false;
        }
    }, []);

    const start = useCallback(async () => {
        if (!file) return;
        newClock();
        running.current = true;
        startedAt.current = Date.now();
        lastSyncAt.current = 0;
        lastBurstAt.current = Date.now();
        lastVoiceAt.current = Date.now();
        lastHeardId.current = comp.current.heard.length ? comp.current.heard[comp.current.heard.length - 1].id : 0;
        limitHit.current = false;
        lastLine.current = -1;
        setLineIndex(-1);
        setNote(null);
        setStatus('searching');
        await comp.current.start('device');
        if (loggedInRef.current) void burst(); // enganche inicial con el modo preciso (un tramo)
    }, [burst, file, newClock]);

    const stop = useCallback(() => {
        running.current = false;
        lastStatus.current = 'off';
        setStatus('off');
    }, []);

    const jumpToLine = useCallback(
        (i: number) => {
            if (!clock.current || !lines[i]) return;
            const now = Date.now();
            clock.current.jumpTo(lines[i].start, now);
            lastSyncAt.current = now;
            lastVoiceAt.current = now;
            setNote((n) => (n === 'no_mic' ? n : null));
        },
        [lines],
    );

    const nudge = useCallback((delta: number) => clock.current?.nudge(delta, Date.now()), []);

    const resumeFromPause = useCallback(() => {
        clock.current?.resume(Date.now());
        lastVoiceAt.current = Date.now();
    }, []);

    /** S-29: la frase leída de una foto sirve para ubicarse si calza con una línea del archivo. */
    const locateText = useCallback(
        (text: string): boolean => {
            if (!index || !clock.current) return false;
            const prevSec = clock.current.now(Date.now());
            const loc = locate(index, text, { prevSec });
            if (loc.confidence !== 'high') return false;
            jumpToLine(loc.lineIndex);
            return true;
        },
        [index, jumpToLine],
    );

    // Ubicación: cada frase nueva (no dudosa) se junta con las de los últimos 15 s y se busca en el archivo.
    useEffect(() => {
        if (!running.current || !index || !clock.current) return;
        const heard = companion.heard;
        const last = heard[heard.length - 1];
        if (!last || last.id === lastHeardId.current) return;
        lastHeardId.current = last.id;
        lastVoiceAt.current = Math.max(lastVoiceAt.current, last.audioEnd);
        const recent = heard.filter((h) => !h.doubtful && h.audioEnd >= last.audioEnd - WINDOW_MS);
        if (recent.length === 0) return;
        const text = recent.map((h) => h.text).join(' ');
        const prevSec = clock.current.now(last.audioEnd);
        const loc = locate(index, text, { prevSec });
        if (loc.confidence !== 'high' || loc.sec === null) return;
        // La frase que contiene el último token alineado fija el instante real del audio.
        let acc = 0;
        let anchorWall = last.audioEnd;
        for (const h of recent) {
            acc += tokenize(h.text).length;
            if (loc.queryEnd < acc) {
                anchorWall = h.audioEnd;
                break;
            }
        }
        const outcome = clock.current.anchor(loc.sec, anchorWall);
        if (outcome !== 'pending') lastSyncAt.current = Date.now();
    }, [companion.heard, index]);

    useEffect(() => {
        if (companion.interim) lastVoiceAt.current = Date.now();
    }, [companion.interim]);

    useEffect(() => {
        if (companion.status === 'error' && (companion.error === 'denied' || companion.error === 'unsupported' || companion.error === 'service')) setNote('no_mic');
    }, [companion.status, companion.error]);

    // Reloj: cada 250 ms mueve la línea, decide el estado, la pausa (S-14) y el reenganche (S-13).
    useEffect(() => {
        const timer = setInterval(() => {
            const c = clock.current;
            if (!running.current || !c) return;
            const now = Date.now();
            const sec = c.now(now);
            if (sec !== null) {
                const li = lineAt(lines, sec);
                if (li !== lastLine.current) {
                    lastLine.current = li;
                    setLineIndex(li);
                }
            }
            let next: SyncStatus;
            if (c.isPaused()) next = 'paused';
            else if (sec === null) next = 'searching';
            else if (now - lastSyncAt.current <= LOST_MS) next = 'synced';
            else next = 'clock';
            if (next !== lastStatus.current) {
                lastStatus.current = next;
                setStatus(next);
            }
            if (c.isPaused() || bursting.current) return;
            if (sec !== null && next !== 'searching' && now - lastVoiceAt.current >= SILENCE_MS) {
                c.pause(now);
                return;
            }
            const action = decideReengage({ now, lastSyncAt: lastSyncAt.current, startedAt: startedAt.current, lastBurstAt: lastBurstAt.current, loggedIn: loggedInRef.current, limitHit: limitHit.current, listening: comp.current.status === 'listening' });
            if (action === 'wait') return;
            lastBurstAt.current = now;
            if (action === 'no_session') setNote('no_session');
            else if (action === 'limit') setNote('limit');
            else void burst();
        }, TICK_MS);
        return () => clearInterval(timer);
    }, [burst, lines]);

    return { status, note, lineIndex, lines, start, stop, jumpToLine, nudge, resumeFromPause, locateText };
}
