import { getSession } from '@lib/auth';
import { apiFetch, ApiError } from './ApiClient';

const API_URL = process.env.EXPO_PUBLIC_FLASHCARD_API_URL;

export type BookLevel = 'A2' | 'B1' | 'B2';
export type BookCoverTone = 'ink' | 'plum' | 'moss' | 'slate' | 'clay' | 'night';
export type BookStatus = 'private' | 'pending_review' | 'approved' | 'rejected' | 'hidden_by_report';
export type ReportReason = 'rights' | 'inappropriate' | 'broken' | 'other';

export interface BookSummary {
    id: string;
    title: string;
    author: string;
    description: string;
    level: BookLevel | null;
    cover: BookCoverTone;
    has_cover?: boolean;
    origin: 'default' | 'user';
    status: BookStatus;
    chapter_count: number;
    char_count: number;
    likes_count: number;
    adds_count: number;
    progress: { chapter_idx: number; position: number } | null;
}

export interface BookOwner {
    full_name: string | null;
    username: string | null;
}

export interface BookChapterInfo {
    idx: number;
    title: string;
    char_count: number;
}

export interface BookDetail extends BookSummary {
    chapters: BookChapterInfo[];
    deck: { id: string; title: string } | null;
    is_owner: boolean;
    liked: boolean;
    in_library: boolean;
    rights_declared: boolean;
    review_note: string | null;
    owner: BookOwner | null;
}

export interface BookChapter {
    idx: number;
    title: string;
    body: string;
    chapter_count: number;
}

export interface MyBooks {
    reading: BookSummary[];
    uploaded: (BookSummary & { review_note: string | null })[];
    library: (BookSummary & { owner: BookOwner | null; available: boolean })[];
}

export interface CommunityBook extends BookSummary {
    owner: BookOwner | null;
    liked: boolean;
    in_library: boolean;
    is_owner: boolean;
}

export interface ReviewBook extends BookSummary {
    owner: BookOwner & { email: string | null };
    rights_declared_at: string | null;
    submitted_at: string | null;
    reports: { reason: ReportReason; note: string; created_at: string }[];
}

export interface UploadPayload {
    title: string;
    author: string;
    level: BookLevel | null;
    source_format: 'epub' | 'txt' | 'pdf';
    chapters: { title: string; body: string }[];
    cover_image?: string;
}

/** Rutas públicas: con sesión va el token (para ver tu progreso); sin sesión, la lectura anónima. */
async function open<T>(path: string): Promise<T> {
    const session = await getSession();
    if (session?.access_token) return apiFetch<T>(path);
    let response: Response;
    try {
        response = await fetch(`${API_URL}${path}`);
    } catch {
        throw new ApiError('network');
    }
    if (!response.ok) throw new ApiError(response.status === 404 ? 'not_found' : 'unknown', response.status);
    return response.json() as Promise<T>;
}

const post = <T>(path: string, body: Record<string, unknown> = {}) => apiFetch<T>(path, { method: 'POST', body });

/** Libros (tabla `books`). Los públicos se ven sin sesión; leer, subir y compartir piden entrar. */
export const BooksService = {
    catalog: () => open<BookSummary[]>('/api/books/catalog'),
    community: (page = 1) => open<CommunityBook[]>(`/api/books/community?page=${page}`),
    get: (id: string) => open<BookDetail>(`/api/books/${encodeURIComponent(id)}`),
    me: () => apiFetch<{ is_admin: boolean; own_count: number; own_limit: number }>('/api/books/me'),
    mine: () => apiFetch<MyBooks>('/api/books/mine'),
    chapter: (id: string, idx: number) => apiFetch<BookChapter>(`/api/books/${encodeURIComponent(id)}/chapters/${idx}`),
    saveProgress: (id: string, chapter_idx: number, position: number) => post<{ ok: true }>(`/api/books/${encodeURIComponent(id)}/progress`, { chapter_idx, position }),
    setDeck: (id: string, deckId: string) => post<{ deck: { id: string; title: string } }>(`/api/books/${encodeURIComponent(id)}/deck`, { deck_id: deckId }),
    upload: (payload: UploadPayload) => post<{ id: string }>('/api/books', payload as unknown as Record<string, unknown>),
    remove: (id: string) => apiFetch<{ ok: true }>(`/api/books/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    share: (id: string) => post<{ status: BookStatus }>(`/api/books/${encodeURIComponent(id)}/share`, { rights_declared: true }),
    unshare: (id: string) => post<{ status: BookStatus }>(`/api/books/${encodeURIComponent(id)}/unshare`),
    toggleLike: (id: string) => post<{ liked: boolean }>(`/api/books/${encodeURIComponent(id)}/like`),
    addToLibrary: (id: string) => post<{ in_library: boolean }>(`/api/books/${encodeURIComponent(id)}/library`),
    removeFromLibrary: (id: string) => apiFetch<{ in_library: boolean }>(`/api/books/${encodeURIComponent(id)}/library`, { method: 'DELETE' }),
    report: (id: string, reason: ReportReason, note: string) => post<{ reported: boolean }>(`/api/books/${encodeURIComponent(id)}/report`, { reason, note }),
    reviewQueue: () => apiFetch<ReviewBook[]>('/api/books/review'),
    review: (id: string, decision: 'approve' | 'reject', note = '') => post<{ status: BookStatus }>(`/api/books/${encodeURIComponent(id)}/review`, { decision, note }),
};

/** Dirección de la imagen de portada (pública), o null si el libro no tiene. */
export const bookCoverUrl = (book: { id: string; has_cover?: boolean }): string | null =>
    book.has_cover && API_URL ? `${API_URL}/api/books/${encodeURIComponent(book.id)}/cover` : null;

/** ~900 caracteres por minuto de lectura (inglés para quien aprende). */
export const readingMinutes = (chars: number) => Math.max(1, Math.round(chars / 900));
