import { extractYouTubeId } from "@lib/youtube";
import { HIDE_YOUTUBE } from "@constants/AppConstants";
import { useRouter } from "expo-router";
import { useShareIntent } from "expo-share-intent";
import { useEffect } from "react";

/** Y4 (nativo): «Compartir → Flashcardia» desde la app de YouTube abre la pantalla con el video. */
export function ShareIntentHandler() {
  const router = useRouter();
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntent();

  useEffect(() => {
    if (!hasShareIntent) return;
    const shared = shareIntent.webUrl || shareIntent.text || "";
    if (!HIDE_YOUTUBE && extractYouTubeId(shared)) {
      router.push({ pathname: "/watch/youtube", params: { url: shared.trim() } } as never);
    }
    resetShareIntent();
  }, [hasShareIntent, shareIntent, resetShareIntent, router]);

  return null;
}
