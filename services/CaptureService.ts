import { apiFetch } from '@services/ApiClient';
import { Platform } from 'react-native';

export interface CaptureCandidate {
    word: string;
    spanish_meaning: string;
    sentence: string;
}

export interface PhotoAnalysis {
    text: string;
    candidates: CaptureCandidate[];
}

const extensionFor = (mime: string) => {
    if (mime.includes('png')) return 'png';
    if (mime.includes('webp')) return 'webp';
    if (mime.includes('heic')) return 'heic';
    return 'jpg';
};

export const CaptureService = {
    /** Lee el texto de la foto y sugiere palabras. Lanza ApiError (no_text, too_large, network, daily_limit...). */
    async analyzePhoto(uri: string, mimeType: string, knownWords: string[]): Promise<PhotoAnalysis> {
        const form = new FormData();
        const name = `photo.${extensionFor(mimeType)}`;
        if (Platform.OS === 'web') {
            const blob = await (await fetch(uri)).blob();
            form.append('image', blob, name);
        } else {
            form.append('image', { uri, name, type: mimeType } as unknown as Blob);
        }
        form.append('known_words', JSON.stringify(knownWords));

        const data = await apiFetch<Partial<PhotoAnalysis>>('/api/capture/photo', { body: form, ai: true });
        const candidates = Array.isArray(data.candidates)
            ? data.candidates.filter((c): c is CaptureCandidate => !!c && typeof c.word === 'string' && c.word.trim() !== '')
            : [];
        return {
            text: typeof data.text === 'string' ? data.text : '',
            candidates: candidates.map((c) => ({
                word: c.word.trim(),
                spanish_meaning: c.spanish_meaning ?? '',
                sentence: c.sentence ?? '',
            })),
        };
    },

    /**
     * Lee solo el subtítulo de una foto de la pantalla (`mode=subtitle`: una sola llamada de IA, sin sugerencias).
     * Cuenta una foto del tope diario. La foto no se guarda. Lanza ApiError (no_text, too_large, network, daily_limit...).
     */
    async readSubtitle(uri: string, mimeType: string): Promise<string> {
        const form = new FormData();
        const name = `photo.${extensionFor(mimeType)}`;
        if (Platform.OS === 'web') {
            const blob = await (await fetch(uri)).blob();
            form.append('image', blob, name);
        } else {
            form.append('image', { uri, name, type: mimeType } as unknown as Blob);
        }
        form.append('mode', 'subtitle');
        const data = await apiFetch<{ text?: unknown }>('/api/capture/photo', { body: form, ai: true });
        return typeof data.text === 'string' ? data.text.trim() : '';
    },
};
