import { pickSubtitleBlock } from '@lib/subtitleBlock';
import { ApiError } from '@services/ApiClient';
import { CaptureService } from '@services/CaptureService';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

export type SubtitlePhotoStage = 'idle' | 'reading' | 'result' | 'error';
export type SubtitlePhotoError = 'no_text' | 'too_large' | 'network' | 'daily_limit' | 'not_logged_in' | 'user_key_failed' | 'camera_denied' | 'unknown';

interface Options {
    /** Se llama con la frase leída (para ubicarse en el archivo de subtítulos, S-29). */
    onText?: (text: string) => void;
}

const toError = (e: unknown): SubtitlePhotoError => {
    if (e instanceof ApiError && (e.code === 'no_text' || e.code === 'too_large' || e.code === 'network' || e.code === 'daily_limit' || e.code === 'not_logged_in' || e.code === 'user_key_failed')) return e.code;
    return 'unknown';
};

/**
 * Foto del subtítulo: toma (o elige) una foto de la pantalla, pide solo el texto y deja la frase lista para tocar.
 * No toca la escucha ni guarda la foto: la dirección solo vive hasta terminar la lectura (o hasta «reintentar»).
 */
export function useSubtitlePhoto({ onText }: Options = {}) {
    const [stage, setStage] = useState<SubtitlePhotoStage>('idle');
    const [text, setText] = useState('');
    const [isolated, setIsolated] = useState(false);
    const [error, setError] = useState<SubtitlePhotoError | null>(null);
    const mounted = useRef(true);
    const pending = useRef<{ uri: string; mimeType: string } | null>(null);
    const onTextRef = useRef(onText);
    onTextRef.current = onText;

    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
        };
    }, []);

    const read = useCallback(async (photo: { uri: string; mimeType: string }) => {
        pending.current = photo;
        setStage('reading');
        setError(null);
        try {
            const raw = await CaptureService.readSubtitle(photo.uri, photo.mimeType);
            if (!mounted.current) return;
            const block = pickSubtitleBlock(raw);
            if (!block.text) {
                setError('no_text');
                setStage('error');
                return;
            }
            pending.current = null; // la foto no se conserva (S-30)
            setText(block.text);
            setIsolated(block.isolated);
            setStage('result');
            onTextRef.current?.(block.text);
        } catch (e) {
            if (!mounted.current) return;
            const code = toError(e);
            if (code !== 'network') pending.current = null;
            setError(code);
            setStage('error');
        }
    }, []);

    const handle = useCallback(
        (result: ImagePicker.ImagePickerResult) => {
            if (result.canceled || !result.assets?.length) return;
            const asset = result.assets[0];
            void read({ uri: asset.uri, mimeType: asset.mimeType || 'image/jpeg' });
        },
        [read],
    );

    const fromLibrary = useCallback(async () => {
        try {
            handle(await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 }));
        } catch {
            setError('unknown');
            setStage('error');
        }
    }, [handle]);

    const fromCamera = useCallback(async () => {
        try {
            const perm = await ImagePicker.requestCameraPermissionsAsync();
            if (!perm.granted) {
                setError('camera_denied');
                setStage('error');
                return;
            }
            handle(await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 }));
        } catch {
            setError('unknown');
            setStage('error');
        }
    }, [handle]);

    /** Botón «Foto del subtítulo»: cámara en el teléfono, selector de fotos en la web de escritorio. */
    const start = useCallback(() => (Platform.OS === 'web' ? fromLibrary() : fromCamera()), [fromCamera, fromLibrary]);

    const retry = useCallback(() => {
        if (pending.current) void read(pending.current);
    }, [read]);

    const close = useCallback(() => {
        pending.current = null;
        setStage('idle');
        setText('');
        setError(null);
    }, []);

    return { stage, text, isolated, error, start, fromLibrary, retry, close, canRetry: !!pending.current };
}
