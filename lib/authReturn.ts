import { Platform } from "react-native";

const KEY = "fc_auth_return";

/** Rutas a las que nunca se vuelve tras entrar. */
const BLOCKED = /^\/(\(auth\)|login|auth-callback|onboarding)(\/|\?|$)/;

/** Devuelve una ruta interna segura para volver, o null si no pasa la validación. */
export function safeNext(v: unknown): string | null {
  const raw = Array.isArray(v) ? v[0] : v;
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//")) return null;
  if (raw.includes("\\") || raw.includes("://")) return null;
  if (BLOCKED.test(raw)) return null;
  return raw;
}

export type PendingReturn = { next?: string; goal?: string; welcome?: boolean };

function store(): Storage | null {
  if (Platform.OS !== "web" || typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** Web: guarda adónde volver antes de salir a Google. En nativo no hace nada. */
export function savePendingReturn(p: PendingReturn): void {
  const st = store();
  if (!st) return;
  try {
    st.setItem(KEY, JSON.stringify(p));
  } catch {
    /* sin almacenamiento: se vuelve al inicio */
  }
}

/** Web: lee y borra lo guardado. En nativo devuelve null. */
export function takePendingReturn(): PendingReturn | null {
  const st = store();
  if (!st) return null;
  try {
    const raw = st.getItem(KEY);
    st.removeItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as PendingReturn;
    return {
      next: safeNext(p.next) ?? undefined,
      goal: typeof p.goal === "string" ? p.goal : undefined,
      welcome: p.welcome === true,
    };
  } catch {
    return null;
  }
}
