import { AiKey, AiProvider, clearAiKey, getAiKey, saveAiKey, subscribeAiKey } from '@lib/aiKey';
import { AiService, AiStatus, rejectReasonOf } from '@services/AiService';
import { ApiError } from '@services/ApiClient';
import { useStore } from '@store/useStore';
import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useRef, useState } from 'react';

export type UsageState = 'loading' | 'ready' | 'offline' | 'unavailable' | 'no_session';
export type KeyState = 'none' | 'editing' | 'checking' | 'saved' | 'saved_untested' | 'rejected';
export type RejectReason = 'invalid' | 'quota' | 'other' | 'network' | 'empty';

const API_URL = process.env.EXPO_PUBLIC_FLASHCARD_API_URL;

export function useAiSettings() {
    const session = useStore((s) => s.session);
    const [usageState, setUsageState] = useState<UsageState>('loading');
    const [status, setStatus] = useState<AiStatus | null>(null);
    const [savedKey, setSavedKey] = useState<AiKey | null>(getAiKey());
    const [keyState, setKeyState] = useState<KeyState>(getAiKey() ? 'saved' : 'none');
    const [rejectReason, setRejectReason] = useState<RejectReason | null>(null);
    const [copied, setCopied] = useState(false);
    const alive = useRef(true);
    const untested = useRef(false);

    useEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
        };
    }, []);

    useEffect(
        () =>
            subscribeAiKey((value) => {
                setSavedKey(value);
                setKeyState((prev) => (value ? (prev === 'saved_untested' ? prev : 'saved') : prev === 'rejected' || prev === 'editing' || prev === 'checking' ? prev : 'none'));
            }),
        [],
    );

    const refresh = useCallback(async () => {
        if (!session) {
            setUsageState('no_session');
            return;
        }
        setUsageState('loading');
        try {
            const data = await AiService.getStatus();
            if (!alive.current) return;
            setStatus(data);
            setUsageState('ready');
        } catch (e) {
            if (!alive.current) return;
            if (e instanceof ApiError && e.code === 'network') setUsageState('offline');
            else if (e instanceof ApiError && e.code === 'not_logged_in') setUsageState('no_session');
            else setUsageState('unavailable');
        }
    }, [session]);

    useEffect(() => {
        refresh();
    }, [refresh]);

    const testAndSave = useCallback(async (provider: AiProvider, rawKey: string) => {
        const key = rawKey.trim();
        if (!key) {
            setRejectReason('empty');
            setKeyState('rejected');
            return;
        }
        setKeyState('checking');
        setRejectReason(null);
        try {
            await AiService.checkKey(provider, key);
            untested.current = false;
            await saveAiKey(provider, key);
            if (alive.current) setKeyState('saved');
        } catch (e) {
            if (!alive.current) return;
            if (e instanceof ApiError && e.code === 'not_found') {
                untested.current = true;
                await saveAiKey(provider, key);
                if (alive.current) setKeyState('saved_untested');
                return;
            }
            if (e instanceof ApiError && e.code === 'user_key_failed') setRejectReason(rejectReasonOf(e));
            else if (e instanceof ApiError && e.code === 'network') setRejectReason('network');
            else setRejectReason('other');
            setKeyState('rejected');
        }
    }, []);

    const removeKey = useCallback(async () => {
        untested.current = false;
        await clearAiKey();
        if (alive.current) {
            setRejectReason(null);
            setKeyState('none');
        }
    }, []);

    const connectorUrl = status?.mcp_url ?? `${API_URL}/mcp`;

    const copyConnector = useCallback(async () => {
        await Clipboard.setStringAsync(connectorUrl);
        setCopied(true);
        setTimeout(() => {
            if (alive.current) setCopied(false);
        }, 2000);
    }, [connectorUrl]);

    return { usageState, status, savedKey, keyState, rejectReason, copied, connectorUrl, refresh, testAndSave, removeKey, copyConnector, setKeyState };
}
