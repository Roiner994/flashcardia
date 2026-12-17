import React, { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { View } from "react-native";
import type { YouTubePlayerHandle, YouTubePlayerProps } from "./youtubePlayerTypes";

let apiPromise: Promise<any> | null = null;

/** Carga la API de iframe de YouTube una sola vez. */
function loadApi(): Promise<any> {
  const w = window as any;
  if (w.YT?.Player) return Promise.resolve(w.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve) => {
    const previous = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = () => {
      previous?.();
      resolve(w.YT);
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(script);
  });
  return apiPromise;
}

export const YouTubePlayer = forwardRef<YouTubePlayerHandle, YouTubePlayerProps>(function YouTubePlayer({ videoId, onTime, onError, radius = 12 }, ref) {
  const host = useRef<HTMLDivElement | null>(null);
  const player = useRef<any>(null);
  const timeCb = useRef(onTime);
  timeCb.current = onTime;

  useImperativeHandle(ref, () => ({
    seekTo: (s) => player.current?.seekTo?.(s, true),
    play: () => player.current?.playVideo?.(),
    pause: () => player.current?.pauseVideo?.(),
  }));

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;
    loadApi().then((YT) => {
      if (cancelled || !host.current) return;
      const mount = document.createElement("div");
      host.current.innerHTML = "";
      host.current.appendChild(mount);
      player.current = new YT.Player(mount, {
        videoId,
        width: "100%",
        height: "100%",
        playerVars: { playsinline: 1, rel: 0, cc_load_policy: 0, modestbranding: 1 },
        events: {
          onError: () => onError?.(),
        },
      });
      timer = setInterval(() => {
        const p = player.current;
        if (!p?.getCurrentTime) return;
        timeCb.current(p.getCurrentTime(), p.getPlayerState?.() === 1);
      }, 250);
    });
    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      try {
        player.current?.destroy?.();
      } catch {
        // ya destruido
      }
      player.current = null;
    };
  }, [videoId, onError]);

  return (
    <View style={{ width: "100%", aspectRatio: 16 / 9, backgroundColor: "#000", borderRadius: radius, overflow: "hidden" }}>
      <div ref={host} style={{ width: "100%", height: "100%" }} />
    </View>
  );
});
