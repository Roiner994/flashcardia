import { ApiError, ApiErrorCode } from '@services/ApiClient';
import { CaptureService } from '@services/CaptureService';
import { DataService } from '@services/DataService';
import { DictionaryService, normalizeWord } from '@services/DictionaryService';
import { ReadingsRepo } from '@services/ReadingsRepo';
import { useStore } from '@store/useStore';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useRef, useState } from 'react';

const MAX_PARALLEL = 4;

export type CaptureStage = 'idle' | 'analyzing' | 'result' | 'adding' | 'done' | 'error';
export type CaptureErrorCode = 'no_text' | 'too_large' | 'network' | 'daily_limit' | 'user_key_failed' | 'not_logged_in' | 'unknown';

export interface Suggestion {
    word: string;
    spanish_meaning: string;
    sentence: string;
    checked: boolean;
}

interface Photo {
    uri: string;
    mimeType: string;
}

const toErrorCode = (e: unknown): CaptureErrorCode => {
    const code: ApiErrorCode = e instanceof ApiError ? e.code : 'unknown';
    switch (code) {
        case 'no_text':
        case 'too_large':
        case 'network':
        case 'daily_limit':
        case 'user_key_failed':
        case 'not_logged_in':
            return code;
        default:
            return 'unknown';
    }
};

const readingTitle = (text: string) => {
    const words = text.trim().split(/\s+/).filter(Boolean);
    const title = words.slice(0, 6).join(' ');
    return words.length > 6 ? `${title}…` : title;
};

export function usePhotoCapture(deckId: string | undefined) {
    const { session, decks, addCard } = useStore();
    const deck = decks.find((d) => d.id === deckId);

    const [stage, setStage] = useState<CaptureStage>('idle');
    const [photo, setPhoto] = useState<Photo | null>(null);
    const [text, setText] = useState('');
    const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
    const [errorCode, setErrorCode] = useState<CaptureErrorCode | null>(null);
    const [cameraDenied, setCameraDenied] = useState(false);
    const [progress, setProgress] = useState({ done: 0, total: 0 });
    const [addedWords, setAddedWords] = useState<string[]>([]);
    const [failedWords, setFailedWords] = useState<Suggestion[]>([]);
    const [savingReading, setSavingReading] = useState(false);
    const [readingError, setReadingError] = useState(false);
    const mounted = useRef(true);

    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
        };
    }, []);

    const analyze = useCallback(
        async (p: Photo) => {
            if (!deckId) return;
            setStage('analyzing');
            setErrorCode(null);
            setReadingError(false);
            try {
                let cards: { front_word: string }[] = [];
                try {
                    cards = await DataService.getCards(deckId);
                } catch {
                    cards = [];
                }
                const analysis = await CaptureService.analyzePhoto(
                    p.uri,
                    p.mimeType,
                    cards.map((c) => c.front_word),
                );
                if (!mounted.current) return;
                setText(analysis.text);
                const seen = new Set<string>();
                const fresh: Suggestion[] = [];
                for (const c of analysis.candidates) {
                    const key = normalizeWord(c.word);
                    if (!key || seen.has(key) || DictionaryService.isInDeck(c.word, cards)) continue;
                    seen.add(key);
                    fresh.push({ ...c, checked: true });
                }
                setSuggestions(fresh);
                setAddedWords([]);
                setFailedWords([]);
                setStage('result');
            } catch (e) {
                if (!mounted.current) return;
                setErrorCode(toErrorCode(e));
                setStage('error');
            }
        },
        [deckId],
    );

    const handleAsset = useCallback(
        (result: ImagePicker.ImagePickerResult) => {
            if (result.canceled || !result.assets?.length) return;
            const asset = result.assets[0];
            const p: Photo = { uri: asset.uri, mimeType: asset.mimeType || 'image/jpeg' };
            setPhoto(p);
            void analyze(p);
        },
        [analyze],
    );

    const pickFromLibrary = useCallback(async () => {
        setCameraDenied(false);
        try {
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                quality: 0.7,
            });
            handleAsset(result);
        } catch {
            setErrorCode('unknown');
            setStage('error');
        }
    }, [handleAsset]);

    const takePhoto = useCallback(async () => {
        setCameraDenied(false);
        try {
            const perm = await ImagePicker.requestCameraPermissionsAsync();
            if (!perm.granted) {
                setCameraDenied(true);
                return;
            }
            const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 });
            handleAsset(result);
        } catch {
            setErrorCode('unknown');
            setStage('error');
        }
    }, [handleAsset]);

    const retrySame = useCallback(() => {
        if (photo) void analyze(photo);
    }, [photo, analyze]);

    const reset = useCallback(() => {
        setStage('idle');
        setPhoto(null);
        setText('');
        setSuggestions([]);
        setErrorCode(null);
        setAddedWords([]);
        setFailedWords([]);
        setReadingError(false);
    }, []);

    const toggle = useCallback((word: string) => {
        setSuggestions((prev) => prev.map((s) => (s.word === word ? { ...s, checked: !s.checked } : s)));
    }, []);

    const setAll = useCallback((checked: boolean) => {
        setSuggestions((prev) => prev.map((s) => ({ ...s, checked })));
    }, []);

    const run = useCallback(
        async (list: Suggestion[], previouslyAdded: string[]) => {
            if (!deckId || list.length === 0) return;
            setStage('adding');
            setProgress({ done: 0, total: list.length });
            const added: string[] = [...previouslyAdded];
            const failed: Suggestion[] = [];
            let done = 0;
            let next = 0;
            const worker = async () => {
                while (next < list.length) {
                    const item = list[next++];
                    try {
                        const def = await DictionaryService.define(item.word, item.sentence || undefined);
                        await addCard(DictionaryService.buildCardData(deckId, def));
                        added.push(def.word);
                    } catch {
                        failed.push(item);
                    }
                    done += 1;
                    if (mounted.current) setProgress({ done, total: list.length });
                }
            };
            await Promise.all(Array.from({ length: Math.min(MAX_PARALLEL, list.length) }, worker));
            if (!mounted.current) return;
            setAddedWords(added);
            setFailedWords(failed);
            setStage('done');
        },
        [deckId, addCard],
    );

    const addSelected = useCallback(() => run(suggestions.filter((s) => s.checked), []), [run, suggestions]);
    const retryFailed = useCallback(() => run(failedWords, addedWords), [run, failedWords, addedWords]);

    /** Guarda el texto leído y devuelve el id de la lectura (o null si falla). */
    const saveReading = useCallback(async (): Promise<string | null> => {
        if (!deckId || !text.trim()) return null;
        setSavingReading(true);
        setReadingError(false);
        try {
            const saved = await ReadingsRepo.save({
                deck_id: deckId,
                source: 'photo',
                title: readingTitle(text),
                body: text,
                words: addedWords,
            });
            return saved.id;
        } catch {
            if (mounted.current) setReadingError(true);
            return null;
        } finally {
            if (mounted.current) setSavingReading(false);
        }
    }, [deckId, text, addedWords]);

    return {
        hasSession: !!session,
        deckTitle: deck?.title ?? '',
        stage,
        photo,
        text,
        suggestions,
        selectedCount: suggestions.filter((s) => s.checked).length,
        errorCode,
        cameraDenied,
        progress,
        addedWords,
        failedWords,
        savingReading,
        readingError,
        pickFromLibrary,
        takePhoto,
        retrySame,
        reset,
        toggle,
        setAll,
        addSelected,
        retryFailed,
        saveReading,
    };
}
