import React, { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import { View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import type { YouTubePlayerHandle, YouTubePlayerProps } from "./youtubePlayerTypes";

const EMBED_BASE = process.env.EXPO_PUBLIC_WEB_URL || "https://flashcardia.roiner123.workers.dev";

/** Nativo: el reproductor de YouTube dentro de una WebView (misma API de iframe que en la web). */
export const YouTubePlayer = forwardRef<YouTubePlayerHandle, YouTubePlayerProps>(function YouTubePlayer({ videoId, onTime, onError, radius = 12 }, ref) {
  const web = useRef<React.ComponentRef<typeof WebView>>(null);
  const source = useMemo(() => ({ uri: `${EMBED_BASE}/embed?v=${encodeURIComponent(videoId)}` }), [videoId]);

  const run = (code: string) => web.current?.injectJavaScript(`${code};true;`);
  useImperativeHandle(ref, () => ({
    seekTo: (s) => run(`player&&player.seekTo(${Number(s)},true)`),
    play: () => run("player&&player.playVideo()"),
    pause: () => run("player&&player.pauseVideo()"),
  }));

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const m = JSON.parse(e.nativeEvent.data);
      if (m.t === "time") onTime(Number(m.s) || 0, !!m.p);
      else if (m.t === "error") onError?.();
    } catch {
      // mensaje ajeno
    }
  };

  return (
    <View style={{ width: "100%", aspectRatio: 16 / 9, backgroundColor: "#000", borderRadius: radius, overflow: "hidden" }}>
      <WebView ref={web} source={source} originWhitelist={["https://*"]} javaScriptEnabled allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} onMessage={onMessage} style={{ backgroundColor: "#000" }} />
    </View>
  );
});
