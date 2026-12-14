// Subtítulos de YouTube pedidos desde el propio aparato (nativo; el navegador no puede por CORS).
// Port de flashcard-api/src/lib/youtube.js: lista de pistas del cliente Android de YouTube y pista en json3.
// Una sola identidad de cliente, fija. Sin dependencias de React Native para poder probarlo con node.
import type { Cue } from './captions';

const PLAYER_URL = 'https://www.youtube.com/youtubei/v1/player?prettyPrint=false';
const CLIENT = { clientName: 'ANDROID', clientVersion: '20.10.38', androidSdkVersion: 34, hl: 'en' };
const UA = 'com.google.android.youtube/20.10.38 (Linux; U; Android 14) gzip';

export type DeviceCaptionsError = 'unavailable' | 'no_captions' | 'no_english' | 'fetch_failed';
export interface DeviceCaptions {
    title: string;
    track: { lang: string; kind: 'manual' | 'asr' };
    cues: Cue[];
}
export class DeviceCaptionsFailure extends Error {
    code: DeviceCaptionsError;
    constructor(code: DeviceCaptionsError) {
        super(code);
        this.code = code;
    }
}

interface RawTrack { baseUrl?: string; languageCode?: string; kind?: string }
const isAsr = (t: RawTrack) => t.kind === 'asr';
const lang = (t: RawTrack) => String(t.languageCode || '').toLowerCase();

/** Inglés: manual "en" > otra manual "en*" > automática "en*". */
export function pickEnglish(tracks: RawTrack[]): RawTrack | null {
    const en = (t: RawTrack) => lang(t) === 'en' || lang(t).startsWith('en-');
    const manual = tracks.filter((t) => !isAsr(t) && en(t));
    const asr = tracks.filter((t) => isAsr(t) && en(t));
    return manual.find((t) => lang(t) === 'en') || manual[0] || asr.find((t) => lang(t) === 'en') || asr[0] || null;
}

export function parseJson3(json: { events?: { segs?: { utf8?: string }[]; tStartMs?: number; dDurationMs?: number }[] }): Cue[] {
    const events = Array.isArray(json?.events) ? json.events : [];
    const cues: Cue[] = [];
    for (const ev of events) {
        if (!Array.isArray(ev?.segs)) continue;
        const text = ev.segs.map((s) => s?.utf8 || '').join('').replace(/\s+/g, ' ').trim();
        if (!/\p{L}/u.test(text)) continue;
        const start = (Number(ev.tStartMs) || 0) / 1000;
        cues.push({ start, end: start + (Number(ev.dDurationMs) || 0) / 1000, text });
    }
    cues.sort((a, b) => a.start - b.start);
    return cues;
}

export async function fetchCaptionsOnDevice(videoId: string, fetchImpl: typeof fetch = fetch): Promise<DeviceCaptions> {
    let player: any;
    try {
        const r = await fetchImpl(PLAYER_URL, {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'user-agent': UA },
            body: JSON.stringify({ context: { client: CLIENT }, videoId }),
        });
        if (!r.ok) throw new DeviceCaptionsFailure('fetch_failed');
        player = await r.json();
    } catch (e) {
        throw e instanceof DeviceCaptionsFailure ? e : new DeviceCaptionsFailure('fetch_failed');
    }
    const status = player?.playabilityStatus?.status;
    if (status && status !== 'OK') throw new DeviceCaptionsFailure('unavailable');
    const title = typeof player?.videoDetails?.title === 'string' ? player.videoDetails.title.slice(0, 200) : '';
    const tracks: RawTrack[] = player?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
    if (!tracks.length) throw new DeviceCaptionsFailure('no_captions');
    const pick = pickEnglish(tracks);
    if (!pick?.baseUrl) throw new DeviceCaptionsFailure('no_english');
    try {
        const u = new URL(pick.baseUrl);
        if (!/(^|\.)youtube\.com$/.test(u.hostname)) throw new DeviceCaptionsFailure('fetch_failed');
        u.searchParams.set('fmt', 'json3');
        const r = await fetchImpl(u.toString(), { headers: { 'user-agent': UA } });
        if (!r.ok) throw new DeviceCaptionsFailure('fetch_failed');
        const text = await r.text();
        if (!text) throw new DeviceCaptionsFailure('fetch_failed');
        const cues = parseJson3(JSON.parse(text));
        if (!cues.length) throw new DeviceCaptionsFailure('no_english');
        return { title, track: { lang: String(pick.languageCode), kind: isAsr(pick) ? 'asr' : 'manual' }, cues };
    } catch (e) {
        throw e instanceof DeviceCaptionsFailure ? e : new DeviceCaptionsFailure('fetch_failed');
    }
}
