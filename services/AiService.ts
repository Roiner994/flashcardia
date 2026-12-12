import { ApiError, apiFetch } from '@services/ApiClient';

export type AiKind = 'define' | 'translate' | 'capture' | 'reading' | 'pronunciation';
export type AiProviderName = 'groq' | 'gemini';

export interface AiStatus {
    usage: Partial<Record<AiKind, { used: number; limit: number }>>;
    credits: number;
    mcp_url?: string;
}

export type KeyRejectReason = 'invalid' | 'quota' | 'other';

export const AI_KINDS: AiKind[] = ['define', 'translate', 'capture', 'reading', 'pronunciation'];

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export const AiService = {
    /** Uso de hoy y créditos. Lanza ApiError; una respuesta sin forma se lanza como `not_found` (= no disponible). */
    async getStatus(): Promise<AiStatus> {
        const data = await apiFetch<Partial<AiStatus> | null>('/api/ai/status');
        const raw = data?.usage;
        if (!raw || typeof raw !== 'object') throw new ApiError('not_found', 0, data, 'bad_shape');
        const usage: AiStatus['usage'] = {};
        for (const kind of AI_KINDS) {
            const row = (raw as Record<string, { used?: unknown; limit?: unknown } | undefined>)[kind];
            if (row && isNum(row.used) && isNum(row.limit)) usage[kind] = { used: row.used, limit: row.limit };
        }
        return {
            usage,
            credits: isNum(data?.credits) ? data.credits : 0,
            mcp_url: typeof data?.mcp_url === 'string' && data.mcp_url ? data.mcp_url : undefined,
        };
    },

    /** Prueba la clave con el proveedor. `ok:true`, o lanza ApiError (`user_key_failed` con `reason`). */
    async checkKey(provider: AiProviderName, key: string): Promise<void> {
        await apiFetch<{ ok: boolean }>('/api/ai/check-key', {
            method: 'POST',
            headers: { 'X-AI-Provider': provider, 'X-AI-Key': key },
        });
    },
};

export const rejectReasonOf = (e: ApiError): KeyRejectReason => {
    const reason = (e.body as { reason?: unknown } | null)?.reason;
    return reason === 'invalid' || reason === 'quota' ? reason : 'other';
};
