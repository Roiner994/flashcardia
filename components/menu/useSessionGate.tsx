import { CustomAlert } from "@components/modals/CustomAlert";
import { useGoLogin } from "@hooks/useGoLogin";
import { useStore } from "@store/useStore";
import React, { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";

/**
 * Lo que usa la IA pide cuenta, igual que dentro del mazo: `guard(accion, mensaje)` ejecuta la acción
 * si hay sesión y, si no, muestra el aviso con «Entrar». `alert` es el elemento que hay que dibujar.
 */
export function useSessionGate() {
  const { t } = useTranslation();
  const session = useStore((s) => s.session);
  const goLogin = useGoLogin();
  const [cfg, setCfg] = useState<{ title: string; message: string } | null>(null);

  const guard = useCallback(
    (action: () => void, messageKey = "deck.loginRequiredAi") => {
      if (session) return action();
      setCfg({ title: t("practice.noSessionTitle"), message: t(messageKey) });
    },
    [session, t],
  );

  const alert = (
    <CustomAlert
      visible={cfg !== null}
      title={cfg?.title ?? ""}
      message={cfg?.message ?? ""}
      onClose={() => setCfg(null)}
      cancelText={t("common.cancel")}
      confirmText={t("practice.goLogin")}
      onConfirm={() => {
        setCfg(null);
        goLogin();
      }}
    />
  );
  return { guard, alert, hasSession: !!session };
}
