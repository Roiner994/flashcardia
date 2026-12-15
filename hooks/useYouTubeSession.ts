import { buildLines, CaptionLine, isSilentLine } from '@lib/captions';
import { YouTubeError, YouTubeErrorCode, YouTubeService } from '@services/YouTubeService';
import { useStore } from '@store/useStore';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type YouTubePhase = 'loading' | 'ready' | 'error';
export type SubMode = 'show' | 'blur' | 'hide';

/** Quita etiquetas de hablante («PELI MOTTO Woo hoo!») y acotaciones («[Music]») que no se dicen. */
const spoken = (text: string) =>
    text
        .replace(/\[[^\]]*\]|\([^)]*\)/g, ' ')
        .replace(/(?:^|\s)(?:[A-Z][A-Z'.-]+ ){1,3}(?=[A-Za-z])/g, ' ')
        .replace(/^\s*-\s*/, '')
        .replace(/\s+/g, ' ')
        .trim();

const AHEAD = 12; // líneas por delante de la actual que se traducen
const MAX_LINE = 300; // tope de la API por línea

/** Subtítulos de un video (inglés de la API, español con /api/translate) y la línea que toca según el segundo. */
export function useYouTubeSession(videoId: string | null) {
    const [phase, setPhase] = useState<YouTubePhase>('loading');
    const [errorCode, setErrorCode] = useState<YouTubeErrorCode | null>(null);
    const [title, setTitle] = useState('');
    const [lines, setLines] = useState<CaptionLine[]>([]);
    const [time, setTime] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [es, setEs] = useState<Record<number, string>>({});
    const [translating, setTranslating] = useState(false);
    const [reload, setReload] = useState(0);
    // Si entra (o sale) una sesión, se vuelve a pedir: un «sesión vencida» anterior ya no vale.
    const sessionKey = useStore((st) => st.session?.user?.id ?? null);
    const pending = useRef(new Set<number>());
    const failedTranslate = useRef(false);

    useEffect(() => {
        if (!videoId) return;
        let cancelled = false;
        setPhase('loading');
        setErrorCode(null);
        setLines([]);
        setEs({});
        pending.current.clear();
        failedTranslate.current = false;
        YouTubeService.getCaptions(videoId)
            .then((data) => {
                if (cancelled) return;
                setTitle(data.title || '');
                setLines(buildLines(data.cues.map((c) => ({ ...c, text: spoken(c.text) })).filter((c) => /\p{L}/u.test(c.text)), { asr: data.track.kind === 'asr' }));
                setPhase('ready');
            })
            .catch((e) => {
                if (cancelled) return;
                setErrorCode(e instanceof YouTubeError ? e.code : 'fetch_failed');
                setPhase('error');
            });
        return () => {
            cancelled = true;
        };
    }, [videoId, reload, sessionKey]);

    const index = useMemo(() => {
        if (!lines.length) return -1;
        let lo = 0;
        let hi = lines.length - 1;
        let found = -1;
        while (lo <= hi) {
            const mid = (lo + hi) >> 1;
            if (lines[mid].start <= time) {
                found = mid;
                lo = mid + 1;
            } else hi = mid - 1;
        }
        return found;
    }, [lines, time]);

    const current = index >= 0 && time < lines[index].end + 0.3 ? lines[index] : null;

    // Traduce las próximas líneas (por lotes de 20 máx.) cuando la línea actual cambia.
    useEffect(() => {
        if (phase !== 'ready' || failedTranslate.current) return;
        const from = Math.max(index, 0);
        const wanted: number[] = [];
        for (let i = from; i < Math.min(lines.length, from + AHEAD) && wanted.length < 20; i++) {
            if (es[i] === undefined && !pending.current.has(i) && !lines[i].silent) wanted.push(i);
        }
        if (!wanted.length) return;
        wanted.forEach((i) => pending.current.add(i));
        setTranslating(true);
        YouTubeService.translate(wanted.map((i) => lines[i].en.slice(0, MAX_LINE)))
            .then((out) => setEs((prev) => ({ ...prev, ...Object.fromEntries(wanted.map((i, k) => [i, out[k] || ''])) })))
            .catch(() => {
                failedTranslate.current = true; // sin español se sigue con el inglés; no se insiste
                setEs((prev) => ({ ...prev, ...Object.fromEntries(wanted.map((i) => [i, ''])) }));
            })
            .finally(() => {
                wanted.forEach((i) => pending.current.delete(i));
                setTranslating(false);
            });
    }, [index, lines, phase, es]);

    const onTime = useCallback((seconds: number, isPlaying: boolean) => {
        setTime(seconds);
        setPlaying(isPlaying);
    }, []);

    /** Siguiente línea con algo que escuchar (salta «[Music]»). */
    const nextAudibleAfter = useCallback(
        (i: number) => {
            for (let k = i + 1; k < lines.length; k++) if (!lines[k].silent && !isSilentLine(lines[k].en)) return k;
            return -1;
        },
        [lines],
    );

    return { phase, errorCode, title, lines, index, current, currentEs: index >= 0 ? es[index] ?? '' : '', translating, time, playing, onTime, retry: () => setReload((n) => n + 1), nextAudibleAfter };
}
