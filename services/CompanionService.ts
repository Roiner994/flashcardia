import { getSession } from '@lib/auth';
import { aiKeyHeaders } from '@lib/aiKey';
import { Platform } from 'react-native';

export type TranscribeErrorCode = 'not_logged_in' | 'no_speech' | 'daily_limit' | 'user_key_failed' | 'too_long' | 'network' | 'unknown';

export class TranscribeError extends Error {
    code: TranscribeErrorCode;
    constructor(code: TranscribeErrorCode) {
        super(code);
        this.name = 'TranscribeError';
        this.code = code;
    }
}

const API_URL = process.env.EXPO_PUBLIC_FLASHCARD_API_URL;

const extensionFor = (mime: string) => (mime.includes('mp4') || mime.includes('m4a') || mime.includes('aac') ? 'm4a' : mime.includes('ogg') ? 'ogg' : mime.includes('wav') ? 'wav' : mime.includes('mpeg') ? 'mp3' : 'webm');

export const CompanionService = {
    /** Modo preciso: Whisper sobre un tramo de hasta ~12 s. El audio no se guarda. Cuenta en el tope diario de pronunciación. */
    async transcribe(audioUri: string): Promise<{ text: string; doubtful: boolean }> {
        const session = await getSession();
        if (!session?.access_token) throw new TranscribeError('not_logged_in');
        const form = new FormData();
        try {
            if (Platform.OS === 'web') {
                const blob = await (await fetch(audioUri)).blob();
                form.append('audio', blob, `audio.${extensionFor(blob.type || 'audio/webm')}`);
            } else {
                form.append('audio', { uri: audioUri, name: 'audio.m4a', type: 'audio/m4a' } as unknown as Blob);
            }
        } catch {
            throw new TranscribeError('unknown');
        }
        let response: Response;
        try {
            response = await fetch(`${API_URL}/api/transcribe`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${session.access_token}`, ...aiKeyHeaders('pronunciation') },
                body: form,
            });
        } catch {
            throw new TranscribeError('network');
        }
        if (!response.ok) {
            if (response.status === 401) throw new TranscribeError('not_logged_in');
            if (response.status === 424) throw new TranscribeError('user_key_failed');
            if (response.status === 429) throw new TranscribeError('daily_limit');
            if (response.status === 422) throw new TranscribeError('no_speech');
            if (response.status === 400 || response.status === 413) throw new TranscribeError('too_long');
            throw new TranscribeError('unknown');
        }
        try {
            const data = await response.json();
            return { text: typeof data.text === 'string' ? data.text.trim() : '', doubtful: data.doubtful === true };
        } catch {
            throw new TranscribeError('unknown');
        }
    },
};
