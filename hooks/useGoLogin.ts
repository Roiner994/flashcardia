import { safeNext } from "@lib/authReturn";
import { usePathname, useRouter } from "expo-router";
import { useCallback } from "react";
import { Platform } from "react-native";

/** Abre la pantalla de cuenta recordando desde dónde se abrió, para volver ahí. */
export function useGoLogin() {
  const router = useRouter();
  const pathname = usePathname();
  return useCallback(() => {
    const here =
      Platform.OS === "web" && typeof window !== "undefined"
        ? window.location.pathname + window.location.search
        : pathname;
    router.push({ pathname: "/(auth)/login", params: safeNext(here) ? { next: here } : {} });
  }, [router, pathname]);
}
