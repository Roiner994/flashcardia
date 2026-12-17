import AsyncStorage from '@react-native-async-storage/async-storage';
import { MAX_SUBTITLE_BYTES, parseSubtitles } from '@lib/subtitles';
import type { ParseReason, SubtitleFile } from '@lib/subtitles';
import * as DocumentPicker from 'expo-document-picker';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

export interface StoredSubtitle {
    id: string;
    title: string;
    lineCount: number;
    savedAt: number;
}
export type LibraryError = ParseReason | 'unreadable' | 'storage';
export type LoadedSubtitle = SubtitleFile & { id: string };

const RECENT_KEY = 'subtitles:recent';
const FILE_KEY = (id: string) => `subtitles:file:${id}`;
const MAX_RECENT = 5;

/**
 * Subtítulos que el usuario sube: se leen en el aparato y se guardan ahí (los últimos 5, ya limpios).
 * Nada de esto sale a la red: este archivo no hace ninguna llamada.
 */
export function useSubtitleLibrary() {
    const [recent, setRecent] = useState<StoredSubtitle[]>([]);
    const [current, setCurrent] = useState<LoadedSubtitle | null>(null);
    const [error, setError] = useState<LibraryError | null>(null);
    const [busy, setBusy] = useState(false);
    const recentRef = useRef<StoredSubtitle[]>([]);

    const saveRecent = useCallback(async (next: StoredSubtitle[]) => {
        recentRef.current = next;
        setRecent(next);
        await AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next));
    }, []);

    useEffect(() => {
        AsyncStorage.getItem(RECENT_KEY)
            .then((raw) => {
                const list = raw ? (JSON.parse(raw) as StoredSubtitle[]) : [];
                recentRef.current = list;
                setRecent(list);
            })
            .catch(() => undefined);
    }, []);

    const persist = useCallback(
        async (file: SubtitleFile): Promise<string> => {
            const id = Date.now().toString(36);
            const payload = JSON.stringify({ format: file.format, lines: file.lines.map((l) => [l.start, l.end, l.text]) });
            const list = recentRef.current.filter((r) => !(r.title === file.title && r.lineCount === file.lines.length));
            const replaced = recentRef.current.filter((r) => !list.includes(r));
            for (const r of replaced) AsyncStorage.removeItem(FILE_KEY(r.id)).catch(() => undefined);
            const write = async () => {
                const next = [{ id, title: file.title, lineCount: file.lines.length, savedAt: Date.now() }, ...list];
                const dropped = next.slice(MAX_RECENT);
                for (const r of dropped) AsyncStorage.removeItem(FILE_KEY(r.id)).catch(() => undefined);
                await AsyncStorage.setItem(FILE_KEY(id), payload);
                await saveRecent(next.slice(0, MAX_RECENT));
            };
            try {
                await write();
            } catch {
                // cuota llena (localStorage en la web): se suelta el más viejo y se reintenta una vez
                try {
                    const oldest = list[list.length - 1];
                    if (oldest) {
                        await AsyncStorage.removeItem(FILE_KEY(oldest.id));
                        list.pop();
                    }
                    await write();
                } catch {
                    setError('storage');
                }
            }
            return id;
        },
        [saveRecent],
    );

    /** Abre el selector de archivos, lee y valida el .srt/.vtt. Devuelve el archivo o null (motivo en `error`). */
    const pick = useCallback(async (): Promise<SubtitleFile | null> => {
        setError(null);
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: Platform.OS === 'web' ? ['.srt', '.vtt', 'text/vtt', 'application/x-subrip'] : ['*/*'],
                copyToCacheDirectory: true,
            });
            if (result.canceled || !result.assets?.[0]) return null;
            const asset = result.assets[0];
            if ((asset.size ?? 0) > MAX_SUBTITLE_BYTES) {
                setError('too_large');
                return null;
            }
            setBusy(true);
            const bytes = Platform.OS === 'web' && asset.file ? new Uint8Array(await asset.file.arrayBuffer()) : new Uint8Array(await (await fetch(asset.uri)).arrayBuffer());
            const parsed = parseSubtitles({ name: asset.name, bytes });
            if (!parsed.ok) {
                setError(parsed.reason);
                return null;
            }
            const id = await persist(parsed.file);
            setCurrent({ ...parsed.file, id });
            return parsed.file;
        } catch {
            setError('unreadable');
            return null;
        } finally {
            setBusy(false);
        }
    }, [persist]);

    const choose = useCallback(async (id: string) => {
        setError(null);
        try {
            const raw = await AsyncStorage.getItem(FILE_KEY(id));
            const meta = recentRef.current.find((r) => r.id === id);
            if (!raw || !meta) throw new Error('missing');
            const data = JSON.parse(raw) as { format: 'srt' | 'vtt'; lines: [number, number, string][] };
            setCurrent({ id, title: meta.title, format: data.format, lines: data.lines.map(([start, end, text]) => ({ start, end, text })) });
        } catch {
            setError('unreadable');
        }
    }, []);

    const unload = useCallback(() => setCurrent(null), []);

    const remove = useCallback(
        async (id: string) => {
            await AsyncStorage.removeItem(FILE_KEY(id)).catch(() => undefined);
            await saveRecent(recentRef.current.filter((r) => r.id !== id)).catch(() => undefined);
            setCurrent((c) => (c?.id === id ? null : c));
        },
        [saveRecent],
    );

    return { recent, current, error, busy, pick, choose, remove, unload };
}
