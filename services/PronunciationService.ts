import { aiKeyHeaders } from '@lib/aiKey';
import { getSession } from '@lib/auth';
import { apiFetch } from './ApiClient';
import { Platform } from 'react-native';

export interface PronunciationWord {
    text: string;
    status: 'ok' | 'missed';
}

export interface PronunciationResult {
    transcript: string;
    score: number;
    words: PronunciationWord[];
    tip: string | null;
}

export type PronunciationErrorCode =
    | 'not_logged_in'
    | 'no_speech'
    | 'daily_limit'
    | 'user_key_failed'
    | 'too_long'
    | 'network'
    | 'unknown';

export class PronunciationError extends Error {
    code: PronunciationErrorCode;
    constructor(code: PronunciationErrorCode, message?: string) {
        super(message ?? code);
        this.name = 'PronunciationError';
        this.code = code;
    }
}

const PRONUNCIATION_API_URL = `${process.env.EXPO_PUBLIC_FLASHCARD_API_URL}/api/pronunciation`;

export const bestScoreKey = (cardId: string, targetText: string) => `${cardId}::${targetText}`;

const extensionFor = (mime: string): string => {
    if (mime.includes('mp4') || mime.includes('m4a') || mime.includes('aac')) return 'm4a';
    if (mime.includes('ogg')) return 'ogg';
    if (mime.includes('wav')) return 'wav';
    if (mime.includes('mpeg') || mime.includes('mp3')) return 'mp3';
    return 'webm';
};

export const PronunciationService = {
    async evaluate(audioUri: string, targetText: string, cardId: string): Promise<PronunciationResult> {
        const session = await getSession();
        if (!session?.access_token) throw new PronunciationError('not_logged_in');

        const form = new FormData();
        try {
            if (Platform.OS === 'web') {
                const blob = await (await fetch(audioUri)).blob();
                const type = blob.type || 'audio/webm';
                form.append('audio', blob, `audio.${extensionFor(type)}`);
            } else {
                form.append('audio', { uri: audioUri, name: 'audio.m4a', type: 'audio/m4a' } as unknown as Blob);
            }
        } catch {
            throw new PronunciationError('unknown', 'Could not read the recording');
        }
        form.append('target_text', targetText);
        form.append('card_id', cardId);

        let response: Response;
        try {
            response = await fetch(PRONUNCIATION_API_URL, {
                method: 'POST',
                headers: { Authorization: `Bearer ${session.access_token}`, ...aiKeyHeaders('pronunciation') },
                body: form,
            });
        } catch {
            throw new PronunciationError('network');
        }

        if (!response.ok) {
            let apiError = '';
            try {
                apiError = (await response.json())?.error ?? '';
            } catch {
                // body not JSON
            }
            if (response.status === 401) throw new PronunciationError('not_logged_in');
            if (response.status === 424) throw new PronunciationError('user_key_failed');
            if (response.status === 429) throw new PronunciationError('daily_limit');
            if (response.status === 422 || apiError === 'no_speech') throw new PronunciationError('no_speech');
            if (response.status === 413 || apiError === 'too_long' || apiError === 'too_large') {
                throw new PronunciationError('too_long');
            }
            throw new PronunciationError('unknown', `API error (${response.status}) ${apiError}`);
        }

        try {
            const data = await response.json();
            return {
                transcript: typeof data.transcript === 'string' ? data.transcript : '',
                score: typeof data.score === 'number' ? data.score : 0,
                words: Array.isArray(data.words) ? data.words : [],
                tip: typeof data.tip === 'string' && data.tip ? data.tip : null,
            };
        } catch {
            throw new PronunciationError('unknown', 'Invalid response');
        }
    },

    /** key `${card_id}::${target_text}` → best score. Never throws: on failure returns {}. */
    async getBestScores(cardIds: string[]): Promise<Record<string, number>> {
        if (cardIds.length === 0) return {};
        try {
            const data = await apiFetch<{ card_id: string; target_text: string; score: number }[]>('/api/data/pronunciation-best', { method: 'POST', body: { card_ids: cardIds } });
            const best: Record<string, number> = {};
            for (const row of data ?? []) {
                const key = bestScoreKey(row.card_id, row.target_text);
                best[key] = Math.max(best[key] ?? 0, row.score ?? 0);
            }
            return best;
        } catch (e) {
            console.warn('Could not load pronunciation scores', e);
            return {};
        }
    },
};
