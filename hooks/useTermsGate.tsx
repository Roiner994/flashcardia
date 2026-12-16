import { TermsSheet } from "@components/legal/TermsSheet";
import { AccountService } from "@services/AccountService";
import { useStore } from "@store/useStore";
import React, { useCallback, useRef, useState } from "react";

// Quién ya aceptó en esta sesión de la app (para no preguntar a la API cada vez).
const acceptedFor = new Set<string>();

/**
 * `ensureAccepted()` resuelve true si la cuenta ya aceptó las condiciones vigentes o las acepta ahora;
 * false si dice «Ahora no». Sin cuenta resuelve true (no hay a quién guardarle la aceptación).
 * `sheet` es el elemento que hay que dibujar.
 */
export function useTermsGate() {
  const session = useStore((s) => s.session);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const version = useRef<string>("");
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const finish = (ok: boolean) => {
    setOpen(false);
    setBusy(false);
    resolver.current?.(ok);
    resolver.current = null;
  };

  const ensureAccepted = useCallback(async (): Promise<boolean> => {
    const userId = session?.user?.id;
    if (!userId) return true;
    if (acceptedFor.has(userId)) return true;
    try {
      const account = await AccountService.getAccount();
      if (account.terms.up_to_date) {
        acceptedFor.add(userId);
        return true;
      }
      version.current = account.terms.current_version;
    } catch {
      return true; // sin conexión no bloqueamos: la API vuelve a preguntar en la próxima acción
    }
    setError(false);
    setOpen(true);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, [session?.user?.id]);

  const onAccept = async () => {
    setBusy(true);
    setError(false);
    try {
      await AccountService.acceptTerms(version.current);
      if (session?.user?.id) acceptedFor.add(session.user.id);
      finish(true);
    } catch {
      setBusy(false);
      setError(true);
    }
  };

  const sheet = <TermsSheet visible={open} busy={busy} error={error} onAccept={onAccept} onDecline={() => finish(false)} />;
  return { ensureAccepted, sheet };
}
