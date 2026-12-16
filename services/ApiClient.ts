import { aiKeyHeaders } from '@lib/aiKey';
import { getSession } from '@lib/auth';

/** Códigos de error que las pantallas saben explicar. */
export type ApiErrorCode =
    | 'not_logged_in'
    | 'daily_limit'
    | 'network'
    | 'no_text'
    | 'too_large'
    | 'bad_request'
    | 'duplicate'
    | 'not_found'
    | 'user_key_failed'
    | 'unknown';

export class ApiError extends Error {
    code: ApiErrorCode;
    status: number;
    /** Cuerpo JSON de la respuesta de error, si lo hubo (p. ej. la tarjeta duplicada). */
    body: unknown;
    constructor(code: ApiErrorCode, status = 0, body: unknown = null, message?: string) {
        super(message ?? code);
        this.name = 'ApiError';
        this.code = code;
        this.status = status;
        this.body = body;
    }
}

const API_URL = process.env.EXPO_PUBLIC_FLASHCARD_API_URL;

const codeFor = (status: number, apiError: string): ApiErrorCode => {
    if (status === 424) return 'user_key_failed';
    if (status === 401) return 'not_logged_in';
    if (status === 429) return 'daily_limit';
    if (status === 413) return 'too_large';
    if (status === 422 && apiError === 'no_text') return 'no_text';
    if (status === 409) return 'duplicate';
    if (status === 404) return 'not_found';
    if (status === 400) return 'bad_request';
    return 'unknown';
};

/**
 * Llama a la API de Flashcardia con la sesión del usuario.
 * `body`: objeto (se manda como JSON) o FormData (se manda tal cual).
 * Lanza ApiError con un código; nunca devuelve una respuesta de error.
 */
export async function apiFetch<T>(
    path: string,
    options: { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: Record<string, unknown> | FormData | ArrayBuffer; headers?: Record<string, string>; ai?: boolean } = {},
): Promise<T> {
    const session = await getSession();
    if (!session?.access_token) throw new ApiError('not_logged_in', 401);

    const headers: Record<string, string> = { ...options.headers, Authorization: `Bearer ${session.access_token}` };
    if (options.ai) Object.assign(headers, aiKeyHeaders());
    let body: BodyInit | undefined;
    if (options.body instanceof FormData || options.body instanceof ArrayBuffer) {
        body = options.body;
    } else if (options.body) {
        headers['Content-Type'] = 'application/json';
        body = JSON.stringify(options.body);
    }

    let response: Response;
    try {
        response = await fetch(`${API_URL}${path}`, { method: options.method ?? (body ? 'POST' : 'GET'), headers, body });
    } catch {
        throw new ApiError('network');
    }

    let json: unknown = null;
    try {
        json = await response.json();
    } catch {
        // respuesta sin JSON
    }

    if (!response.ok) {
        const apiError = typeof (json as { error?: unknown })?.error === 'string' ? (json as { error: string }).error : '';
        throw new ApiError(codeFor(response.status, apiError), response.status, json, apiError || `HTTP ${response.status}`);
    }
    return json as T;
}

/** Cabecera de sesión si la hay; las llamadas públicas la mandan para que la API oculte lo bloqueado. */
export async function authHeaders(): Promise<Record<string, string>> {
    const session = await getSession();
    return session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {};
}
