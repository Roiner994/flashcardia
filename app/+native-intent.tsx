/** Enlaces del sistema: «Compartir → Flashcardia» llega como flashcardia://dataUrl=flashcardiaShareKey…
 *  No es una ruta; se manda al inicio y ShareIntentHandler abre la pantalla del video. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    if (path.includes("dataUrl=flashcardiaShareKey")) return "/";
    return path;
  } catch {
    return "/";
  }
}
