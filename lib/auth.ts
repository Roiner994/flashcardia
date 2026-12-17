import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import 'react-native-url-polyfill/auto';

export type AppSession = {
  access_token: string;
  expires_at: number;
  user: { id: string; email: string; user_metadata: { full_name?: string | null; avatar_url?: string | null } };
};

export const secureStorage = {
  getItem: async (key: string): Promise<string | null> => {
    if (Platform.OS === 'web') return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
    return SecureStore.getItemAsync(key);
  },
  setItem: async (key: string, value: string): Promise<void> => {
    if (Platform.OS === 'web') { if (typeof window !== 'undefined') window.localStorage.setItem(key, value); return; }
    await SecureStore.setItemAsync(key, value);
  },
  removeItem: async (key: string): Promise<void> => {
    if (Platform.OS === 'web') { if (typeof window !== 'undefined') window.localStorage.removeItem(key); return; }
    await SecureStore.deleteItemAsync(key);
  },
};

const API_URL = process.env.EXPO_PUBLIC_FLASHCARD_API_URL;
const listeners = new Set<(session: AppSession | null) => void>();
let current: AppSession | null = null;
let loaded = false;

type AuthUser = { id: string; email: string; name?: string | null; image?: string | null };
type AuthSession = { session: { token: string; expiresAt: string }; user: AuthUser };

async function save(session: AppSession | null) {
  current = session;
  loaded = true;
  if (session) {
    await secureStorage.setItem('fc_auth_token', session.access_token);
    await secureStorage.setItem('fc_auth_session', JSON.stringify(session));
  } else {
    await secureStorage.removeItem('fc_auth_token');
    await secureStorage.removeItem('fc_auth_session');
  }
  listeners.forEach(listener => listener(session));
  return session;
}

async function request(path: string, options: RequestInit = {}) {
  const response = await fetch(`${API_URL}/api/auth/${path}`, options);
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.message || `HTTP ${response.status}`) as Error & { code?: string; status?: number };
    error.code = data?.code;
    error.status = response.status;
    throw error;
  }
  return { data, response };
}

function convert(data: AuthSession, token: string): AppSession {
  return { access_token: token, expires_at: Math.floor(new Date(data.session.expiresAt).getTime() / 1000), user: {
    id: data.user.id, email: data.user.email,
    user_metadata: { full_name: data.user.name, avatar_url: data.user.image },
  } };
}

export async function getSession(): Promise<AppSession | null> {
  if (!loaded) {
    // Limpia la sesión que dejó Supabase en la web (ya no se usa desde la migración a Cloudflare).
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      Object.keys(window.localStorage).filter((k) => /^sb-.*-auth-token$/.test(k)).forEach((k) => window.localStorage.removeItem(k));
    }
    const value = await secureStorage.getItem('fc_auth_session');
    try { current = value ? JSON.parse(value) : null; } catch { current = null; }
    loaded = true;
  }
  return current;
}

export async function restoreSession(): Promise<AppSession | null> {
  const token = await secureStorage.getItem('fc_auth_token');
  if (!token) return save(null);
  try {
    const { data } = await request('get-session', { headers: { Authorization: `Bearer ${token}` } });
    return data ? save(convert(data, token)) : save(null);
  } catch (error) {
    if ((error as { status?: number }).status === 401) return save(null);
    if (error instanceof TypeError) { const cached = await getSession(); return save(cached); }
    throw error;
  }
}

async function login(path: string, body: object) {
  const { data } = await request(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  await secureStorage.setItem('fc_auth_token', data.token);
  return restoreSession();
}

export const signInWithPassword = (email: string, password: string) => login('sign-in/email', { email, password });
export const signUp = (email: string, password: string) => login('sign-up/email', { email, password, name: email });
export const signInWithGoogleIdToken = (token: string) => login('sign-in/social', { provider: 'google', idToken: { token } });
export async function startGoogleWeb() {
  const { data } = await request('sign-in/social', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider: 'google', callbackURL: `${window.location.origin}/auth-callback` }) });
  window.location.assign(data.url);
}
export async function completeGoogleWeb() {
  const { data, response } = await request('get-session', { credentials: 'include' });
  const token = response.headers.get('set-auth-token');
  if (!data || !token) throw new Error('No active session');
  return save(convert(data, token));
}
export async function changePassword(currentPassword: string, newPassword: string) {
  const session = await getSession();
  if (!session) throw new Error('No active session');
  await request('change-password', { method: 'POST', headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ currentPassword, newPassword }) });
}
export async function signOut() {
  const session = await getSession();
  try {
    if (session) await request('sign-out', { method: 'POST', headers: { Authorization: `Bearer ${session.access_token}` } });
  } finally {
    await save(null);
  }
}
/** Olvida la sesión de este aparato sin avisar a la API (p. ej. tras borrar la cuenta). */
export const clearLocalSession = () => save(null);
export const refreshSession = restoreSession;
export function onAuthChange(cb: (session: AppSession | null) => void): () => void {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}
