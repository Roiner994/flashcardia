import React, { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import { View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import type { YouTubePlayerHandle, YouTubePlayerProps } from "./youtubePlayerTypes";

const html = (videoId: string) => `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,#p{margin:0;height:100%;background:#000}</style></head><body><div id="p"></div>
<script src="https://www.youtube.com/iframe_api"></script>
<script>
var player;
function send(m){window.ReactNativeWebView.postMessage(JSON.stringify(m));}
function onYouTubeIframeAPIReady(){
  player=new YT.Player('p',{videoId:'${videoId}',width:'100%',height:'100%',playerVars:{playsinline:1,rel:0,cc_load_policy:0,modestbranding:1},events:{onError:function(){send({t:'error'});}}});
  setInterval(function(){if(player&&player.getCurrentTime){send({t:'time',s:player.getCurrentTime(),p:player.getPlayerState()===1});}},250);
}
</script></body></html>`;

/** Nativo: el reproductor de YouTube dentro de una WebView (misma API de iframe que en la web). */
export const YouTubePlayer = forwardRef<YouTubePlayerHandle, YouTubePlayerProps>(function YouTubePlayer({ videoId, onTime, onError }, ref) {
  const web = useRef<React.ComponentRef<typeof WebView>>(null);
  const source = useMemo(() => ({ html: html(videoId), baseUrl: "https://www.youtube.com" }), [videoId]);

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
    <View style={{ width: "100%", aspectRatio: 16 / 9, backgroundColor: "#000", borderRadius: 12, overflow: "hidden" }}>
      <WebView ref={web} source={source} originWhitelist={["*"]} javaScriptEnabled allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} onMessage={onMessage} style={{ backgroundColor: "#000" }} />
    </View>
  );
});
