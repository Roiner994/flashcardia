import { secureStorage } from '@lib/auth';

export type AiProvider = 'groq' | 'gemini';
export interface AiKey {
    provider: AiProvider;
    key: string;
}

const STORAGE_KEY = 'fc_ai_key';
const listeners = new Set<(value: AiKey | null) => void>();
let current: AiKey | null = null;

const isProvider = (v: unknown): v is AiProvider => v === 'groq' || v === 'gemini';

const emit = () => listeners.forEach((fn) => fn(current));

/** Lee la clave guardada en este dispositivo y llena la copia en memoria. */
export async function loadAiKey(): Promise<AiKey | null> {
    try {
        const raw = await secureStorage.getItem(STORAGE_KEY);
        const parsed = raw ? (JSON.parse(raw) as Partial<AiKey>) : null;
        current = parsed && isProvider(parsed.provider) && typeof parsed.key === 'string' && parsed.key ? { provider: parsed.provider, key: parsed.key } : null;
    } catch {
        current = null;
    }
    emit();
    return current;
}

export async function saveAiKey(provider: AiProvider, key: string): Promise<void> {
    current = { provider, key: key.trim() };
    await secureStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    emit();
}

export async function clearAiKey(): Promise<void> {
    current = null;
    try {
        await secureStorage.removeItem(STORAGE_KEY);
    } finally {
        emit();
    }
}

export const getAiKey = (): AiKey | null => current;

/** Cabeceras del contrato. Con Gemini la pronunciación va por el camino normal (sin cabeceras). */
export function aiKeyHeaders(kind?: 'pronunciation'): Record<string, string> {
    if (!current) return {};
    if (kind === 'pronunciation' && current.provider === 'gemini') return {};
    return { 'X-AI-Provider': current.provider, 'X-AI-Key': current.key };
}

export function subscribeAiKey(fn: (value: AiKey | null) => void): () => void {
    listeners.add(fn);
    return () => {
        listeners.delete(fn);
    };
}
