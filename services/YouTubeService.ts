import { Platform } from 'react-native';
import type { Cue } from '@lib/captions';
import { DeviceCaptionsFailure, fetchCaptionsOnDevice } from '@lib/youtubeDevice';
import { ApiError, apiFetch } from './ApiClient';

export type YouTubeErrorCode = 'no_captions' | 'no_english' | 'unavailable' | 'fetch_failed' | 'network' | 'not_logged_in';

export class YouTubeError extends Error {
    code: YouTubeErrorCode;
    constructor(code: YouTubeErrorCode) {
        super(code);
        this.name = 'YouTubeError';
        this.code = code;
    }
}

export interface VideoCaptions {
    title: string;
    track: { lang: string; kind: 'manual' | 'asr' };
    cues: Cue[];
}

const KNOWN: YouTubeErrorCode[] = ['no_captions', 'no_english', 'unavailable', 'fetch_failed'];

export const YouTubeService = {
    /** Subtítulos en inglés del video, leídos desde el aparato (nativo) o por la API (la web no puede: CORS). */
    async getCaptions(videoId: string): Promise<VideoCaptions> {
        // En el teléfono se piden directo a YouTube (desde Cloudflare casi siempre los rechaza); si falla, cae a la API.
        if (Platform.OS !== 'web') {
            try {
                return await fetchCaptionsOnDevice(videoId);
            } catch (e) {
                if (e instanceof DeviceCaptionsFailure && e.code === 'unavailable') throw new YouTubeError('unavailable');
            }
        }
        try {
            const data = await apiFetch<VideoCaptions>(`/api/youtube/captions?v=${encodeURIComponent(videoId)}`);
            if (!Array.isArray(data?.cues) || data.cues.length === 0) throw new YouTubeError('no_english');
            return data;
        } catch (e) {
            if (e instanceof YouTubeError) throw e;
            if (e instanceof ApiError) {
                if (e.code === 'network') throw new YouTubeError('network');
                if (e.code === 'not_logged_in') throw new YouTubeError('not_logged_in');
                const apiCode = (e.body as { error?: string } | null)?.error as YouTubeErrorCode | undefined;
                if (apiCode && KNOWN.includes(apiCode)) throw new YouTubeError(apiCode);
            }
            throw new YouTubeError('fetch_failed');
        }
    },

    /** Español de hasta 20 líneas (la API traduce con caché; cada línea de ≤300 caracteres). */
    async translate(lines: string[]): Promise<string[]> {
        const data = await apiFetch<{ es: (string | null)[] }>('/api/translate', { ai: true, body: { lines } });
        return lines.map((_, i) => (typeof data?.es?.[i] === 'string' ? (data.es[i] as string) : ''));
    },
};
