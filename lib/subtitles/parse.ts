import { decodeText } from './decode.ts';
import { cleanCueText, tokenize } from './normalize.ts';

export const MAX_SUBTITLE_BYTES = 2 * 1024 * 1024;
export type ParseReason = 'empty' | 'no_timing' | 'too_large' | 'not_english';
export interface SubtitleLine {
    start: number;
    end: number;
    text: string;
}
export interface SubtitleFile {
    title: string;
    format: 'srt' | 'vtt';
    lines: SubtitleLine[];
}

const TIME_RE = /(?:(\d{1,2}):)?(\d{1,2}):(\d{2})[,.](\d{1,3})\s*-->\s*(?:(\d{1,2}):)?(\d{1,2}):(\d{2})[,.](\d{1,3})/;
const EN_ONLY = new Set(['the', 'and', 'you', 'is', 'it', 'to', 'of', 'what', 'that', 'this', 'i', 'my', 'your', 'are', 'was', 'have', 'with', 'for', 'just', 'know', 'we', 'she', 'they', 'do', "don't", "i'm", "it's", 'not', 'can', 'will', 'be', 'there', 'get', 'right', 'okay']);

const sec = (h: string | undefined, m: string, s: string, ms: string) => Number(h ?? 0) * 3600 + Number(m) * 60 + Number(s) + Number(ms.padEnd(3, '0')) / 1000;

export function titleFromName(name: string): string {
    const base = name.replace(/\.[^.]+$/, '').replace(/[._]+/g, ' ').replace(/\s+/g, ' ').trim();
    return base.slice(0, 60);
}

export function parseSubtitles(input: { name: string; bytes: Uint8Array }): { ok: true; file: SubtitleFile } | { ok: false; reason: ParseReason } {
    if (input.bytes.length > MAX_SUBTITLE_BYTES) return { ok: false, reason: 'too_large' };
    const text = decodeText(input.bytes).replace(/^﻿/, '').replace(/\r\n?/g, '\n');
    if (!text.trim()) return { ok: false, reason: 'empty' };
    const format = text.trimStart().startsWith('WEBVTT') ? 'vtt' : 'srt';
    const lines: SubtitleLine[] = [];
    let sawTiming = false;
    for (const block of text.split(/\n\s*\n/)) {
        const rows = block.split('\n');
        const first = rows.find((r) => r.trim() !== '')?.trim() ?? '';
        if (/^(WEBVTT|NOTE|STYLE|REGION)\b/.test(first) && !rows.some((r) => TIME_RE.test(r))) continue;
        const ti = rows.findIndex((r) => TIME_RE.test(r));
        if (ti < 0) continue;
        sawTiming = true;
        const m = TIME_RE.exec(rows[ti]) as RegExpExecArray;
        const start = sec(m[1], m[2], m[3], m[4]);
        const end = sec(m[5], m[6], m[7], m[8]);
        const clean = cleanCueText(rows.slice(ti + 1).join('\n'));
        if (clean) lines.push({ start, end: Math.max(end, start), text: clean });
    }
    if (!sawTiming) return { ok: false, reason: 'no_timing' };
    if (lines.length === 0) return { ok: false, reason: 'empty' };
    lines.sort((a, b) => a.start - b.start);
    const tokens = lines.flatMap((l) => tokenize(l.text));
    if (tokens.length >= 20 && tokens.filter((w) => EN_ONLY.has(w)).length / tokens.length < 0.12) return { ok: false, reason: 'not_english' };
    return { ok: true, file: { title: titleFromName(input.name), format, lines } };
}
