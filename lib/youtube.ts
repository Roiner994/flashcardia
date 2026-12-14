const ID_RE = /^[A-Za-z0-9_-]{11}$/;

/** Id del video a partir de un enlace de YouTube (watch, youtu.be, shorts, embed, live) o de texto compartido con un enlace dentro. */
export function extractYouTubeId(input: string): string | null {
  const text = (input || "").trim();
  if (!text) return null;
  const urlMatch = text.match(/https?:\/\/[^\s]+/i);
  const candidate = urlMatch ? urlMatch[0] : text;
  if (ID_RE.test(candidate)) return candidate;
  try {
    const url = new URL(candidate.startsWith("http") ? candidate : `https://${candidate}`);
    const host = url.hostname.replace(/^www\.|^m\./, "");
    if (host === "youtu.be") {
      const id = url.pathname.split("/")[1] ?? "";
      return ID_RE.test(id) ? id : null;
    }
    if (host === "youtube.com" || host === "music.youtube.com" || host === "youtube-nocookie.com") {
      const v = url.searchParams.get("v");
      if (v && ID_RE.test(v)) return v;
      const m = url.pathname.match(/^\/(?:shorts|embed|live|v)\/([A-Za-z0-9_-]{11})/);
      if (m) return m[1];
    }
  } catch {
    // no era un enlace
  }
  return null;
}

/** Enlace al segundo exacto: es lo que guarda la tarjeta («Ver en el video»). */
export function youtubeLinkAt(videoId: string, seconds: number): string {
  return `https://www.youtube.com/watch?v=${videoId}&t=${Math.max(0, Math.floor(seconds))}s`;
}
