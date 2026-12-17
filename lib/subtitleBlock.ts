/**
 * Elige el bloque del subtítulo dentro del texto que la API leyó de una foto (S-27).
 * La API ya intenta devolver solo el subtítulo; esto es la segunda red por si llegan menús, marcas de agua,
 * reloj del reproductor, etc. Si no se distingue un bloque claro, devuelve todo el texto (`isolated: false`).
 */
export interface SubtitleBlock {
    text: string;
    /** true si se descartó algo y se dejó solo el bloque del subtítulo. */
    isolated: boolean;
}

const URL_RE = /(https?:\/\/|www\.|\.(com|net|org|tv|app)\b)/i;
const CLOCK_RE = /\b\d{1,2}:\d{2}(:\d{2})?\b/;

const wordsOf = (line: string) => line.match(/\p{L}+(?:['’-]\p{L}+)*/gu) ?? [];

/** Una línea que claramente no es diálogo: reloj, enlace, una sola palabra suelta, casi sin letras. */
function isNoise(line: string): boolean {
    const t = line.trim();
    if (!t) return true;
    if (URL_RE.test(t) || CLOCK_RE.test(t)) return true;
    const letters = (t.match(/\p{L}/gu) ?? []).length;
    if (letters / t.length < 0.6) return true;
    const words = wordsOf(t);
    if (words.length <= 1 && !/[.!?…,]$/.test(t)) return true; // «Netflix», «PLAY», un botón
    if (words.length <= 2 && t === t.toUpperCase() && letters > 0) return true; // «SKIP INTRO», marcas
    return false;
}

const looksLikeSentence = (lines: string[]) => {
    const words = lines.flatMap(wordsOf);
    return words.length >= 3 && /\p{Ll}/u.test(lines.join(' '));
};

export function pickSubtitleBlock(raw: string): SubtitleBlock {
    const all = raw.replace(/\r/g, '').trim();
    if (!all) return { text: '', isolated: false };
    // Bloques separados por línea en blanco; dentro de cada uno se quitan las líneas de ruido.
    const blocks = all
        .split(/\n\s*\n/)
        .map((b) => b.split('\n').map((l) => l.trim()).filter(Boolean))
        .map((lines) => lines.filter((l) => !isNoise(l)))
        .filter((lines) => lines.length > 0);
    const dropped = all.split('\n').map((l) => l.trim()).filter(Boolean).length - blocks.reduce((n, b) => n + b.length, 0);
    const sentences = blocks.filter(looksLikeSentence);
    if (sentences.length === 0) return { text: all.replace(/\s*\n\s*/g, ' '), isolated: false };
    // Los subtítulos van abajo del cuadro: el último bloque con forma de frase.
    const chosen = sentences[sentences.length - 1];
    const text = chosen.join(' ').replace(/\s+/g, ' ').trim();
    return { text, isolated: dropped > 0 || blocks.length > 1 };
}
