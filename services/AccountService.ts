import { apiFetch } from './ApiClient';

export type Account = {
    id: string;
    email: string;
    has_password: boolean;
    recent_login: boolean;
    terms: { current_version: string; accepted_version: string | null; accepted_at: string | null; up_to_date: boolean };
};

export type DeleteSummary = { decks: number; cards: number; files: number };

export const AccountService = {
    getAccount: () => apiFetch<Account>('/api/account'),

    /** Borra la cuenta y todo lo suyo. Irreversible. */
    deleteAccount: (password?: string) =>
        apiFetch<{ deleted: boolean; summary: DeleteSummary }>('/api/account/delete', {
            method: 'POST',
            body: { confirm: 'DELETE', ...(password ? { password } : {}) },
        }),

    acceptTerms: (version: string) =>
        apiFetch<{ accepted_version: string; up_to_date: boolean }>('/api/account/terms', { method: 'PUT', body: { version } }),
};
