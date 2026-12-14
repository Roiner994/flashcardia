export interface YouTubePlayerHandle {
  seekTo: (seconds: number) => void;
  play: () => void;
  pause: () => void;
}

export interface YouTubePlayerProps {
  videoId: string;
  /** Se llama ~4 veces por segundo con el segundo actual y si está reproduciendo. */
  onTime: (seconds: number, playing: boolean) => void;
  onError?: () => void;
}
