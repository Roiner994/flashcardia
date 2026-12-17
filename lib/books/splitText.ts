// Parte un texto en capítulos. Puro (sin red ni UI): lo usa la subida de libros y lo prueba scripts/test-books-parse.js.
// Solo importa rutas relativas.

export type ParsedChapter = { title: string; body: string };
export type BookParseError = 'unsupported' | 'too_large' | 'bad_format' | 'drm' | 'no_text' | 'garbled' | 'too_long' | 'pdf_web_only';

export class BookParseFailure extends Error {
    code: BookParseError;
    constructor(code: BookParseError) {
        super(code);
        this.name = 'BookParseFailure';
        this.code = code;
    }
}

export const MAX_FILE_BYTES = 15 * 1024 * 1024;
export const MAX_TOTAL_CHARS = 500_000;
export const MAX_CHAPTER_CHARS = 20_000;
export const MAX_CHAPTERS = 200;
const MIN_CHAPTER_CHARS = 200;
const TARGET_PART_CHARS = 4000;

const NUMBER_WORDS = 'one|two|three|four|five|six|seven|eight|nine|ten|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez';
const HEADING_WORD = new RegExp(`^(chapter|cap[ií]tulo|part|parte|book|libro)\\s+([0-9]+|[ivxlc]+|${NUMBER_WORDS})\\b`, 'i');
const ROMAN_ONLY = /^[IVXLC]+\.?$/;

/** \r\n → \n; corta entre «*** START OF» y «*** END OF» si existen; une las líneas de un párrafo; párrafos con \n\n. */
export function normalizeText(raw: string): string {
    let text = raw.replace(/\u0000/g, '').replace(/\r\n?/g, '\n');
    const start = text.search(/^\*\*\* ?START OF .*$/m);
    if (start >= 0) {
        const afterStart = text.indexOf('\n', start);
        text = afterStart >= 0 ? text.slice(afterStart + 1) : '';
    }
    const end = text.search(/^\*\*\* ?END OF .*$/m);
    if (end >= 0) text = text.slice(0, end);
    const hasBlankLines = /\n[ \t]*\n/.test(text);
    const blocks = hasBlankLines ? text.split(/\n[ \t]*\n+/) : text.split('\n');
    return blocks
        .map((block) => (hasBlankLines ? block.split('\n').map((l) => l.trim()).filter(Boolean).join(' ') : block.trim()).replace(/[ \t]{2,}/g, ' '))
        .filter(Boolean)
        .join('\n\n');
}

const isHeading = (p: string) => {
    if (p.length > 80 || p.includes('\n')) return false;
    if (HEADING_WORD.test(p) || ROMAN_ONLY.test(p)) return true;
    const letters = p.replace(/[^\p{L}]/gu, '');
    return letters.length >= 3 && p === p.toUpperCase() && p !== p.toLowerCase() && !/[.!?]$/.test(p);
};

const titleCase = (s: string) => (s === s.toUpperCase() && s !== s.toLowerCase() ? s.toLowerCase().replace(/(^|[\s(-])(\p{L})/gu, (_m, a, b) => a + b.toUpperCase()) : s);

/** Parte por encabezados («Chapter N», números romanos, MAYÚSCULAS) si hay al menos 2; si no, por tamaño. */
export function splitChapters(text: string, fallbackTitle: (n: number) => string): ParsedChapter[] {
    const paragraphs = text.split(/\n\n+/).filter(Boolean);
    const headingAt = paragraphs.map((p, i) => (isHeading(p) ? i : -1)).filter((i) => i >= 0);
    const chapters: ParsedChapter[] = [];
    if (headingAt.length >= 2) {
        if (headingAt[0] > 0) {
            const lead = paragraphs.slice(0, headingAt[0]).join('\n\n');
            if (lead.length >= MIN_CHAPTER_CHARS) chapters.push({ title: fallbackTitle(1), body: lead });
        }
        headingAt.forEach((at, k) => {
            const stop = k + 1 < headingAt.length ? headingAt[k + 1] : paragraphs.length;
            let title = titleCase(paragraphs[at]);
            let from = at + 1;
            // «CHAPTER I» seguido de una línea corta sin punto final: es el nombre del capítulo.
            const next = paragraphs[from];
            if (next && from < stop && next.length <= 60 && !/[.!?]$/.test(next)) {
                title = `${title}: ${titleCase(next)}`;
                from += 1;
            }
            chapters.push({ title, body: paragraphs.slice(from, stop).join('\n\n') });
        });
        return chapters;
    }
    let current: string[] = [];
    let size = 0;
    const flush = () => {
        if (!current.length) return;
        chapters.push({ title: fallbackTitle(chapters.length + 1), body: current.join('\n\n') });
        current = [];
        size = 0;
    };
    for (const p of paragraphs) {
        current.push(p);
        size += p.length + 2;
        if (size >= TARGET_PART_CHARS) flush();
    }
    flush();
    return chapters;
}

/** Parte un cuerpo que pasa del tope en trozos de párrafos enteros, de tamaño parecido. */
function splitLong(body: string): string[] {
    const parts = Math.ceil(body.length / MAX_CHAPTER_CHARS);
    const goal = Math.ceil(body.length / parts);
    const out: string[] = [];
    let current: string[] = [];
    let size = 0;
    const push = () => {
        if (current.length) out.push(current.join('\n\n'));
        current = [];
        size = 0;
    };
    const pieces = body.split(/\n\n+/).flatMap((p) => {
        // Un párrafo gigante se corta por frases o, en último caso, a mano.
        if (p.length <= MAX_CHAPTER_CHARS) return [p];
        const chunks: string[] = [];
        for (let i = 0; i < p.length; i += 8000) chunks.push(p.slice(i, i + 8000));
        return chunks;
    });
    for (const p of pieces) {
        if (size > 0 && size + p.length > MAX_CHAPTER_CHARS) push();
        current.push(p);
        size += p.length + 2;
        if (size >= goal) push();
    }
    push();
    return out;
}

/** Une los capítulos de menos de 200 caracteres con el siguiente, parte los de más de 20.000 y valida topes. */
export function finalizeChapters(chapters: ParsedChapter[]): ParsedChapter[] {
    const merged: ParsedChapter[] = [];
    let carry = '';
    for (const chapter of chapters) {
        const body = [carry, chapter.body.trim()].filter(Boolean).join('\n\n');
        if (body.length < MIN_CHAPTER_CHARS) {
            carry = body;
            continue;
        }
        carry = '';
        merged.push({ title: chapter.title.trim().slice(0, 200) || 'Chapter', body });
    }
    if (carry) {
        if (merged.length) merged[merged.length - 1].body += `\n\n${carry}`;
        else merged.push({ title: chapters[0]?.title.trim().slice(0, 200) || 'Chapter', body: carry });
    }
    const out: ParsedChapter[] = [];
    for (const chapter of merged) {
        if (chapter.body.length <= MAX_CHAPTER_CHARS) {
            out.push(chapter);
            continue;
        }
        const pieces = splitLong(chapter.body);
        pieces.forEach((body, i) => out.push({ title: `${chapter.title} (${i + 1}/${pieces.length})`.slice(0, 200), body }));
    }
    const total = out.reduce((n, c) => n + c.body.length, 0);
    if (total > MAX_TOTAL_CHARS || out.length > MAX_CHAPTERS) throw new BookParseFailure('too_long');
    return out;
}

/** Lanza `no_text` (casi sin letras) o `garbled` (texto roto) si el texto no sirve para leer. */
export function checkText(text: string): void {
    const nonSpace = text.replace(/\s/g, '');
    const letters = (nonSpace.match(/\p{L}/gu) ?? []).length;
    const replacement = (nonSpace.match(/�/g) ?? []).length;
    if (nonSpace.length >= MIN_CHAPTER_CHARS && (letters / nonSpace.length < 0.6 || replacement / nonSpace.length > 0.005)) throw new BookParseFailure('garbled');
    if (letters < MIN_CHAPTER_CHARS) throw new BookParseFailure('no_text');
    const words = text.split(/\s+/).filter((w) => /\p{L}/u.test(w));
    const withVowel = words.filter((w) => /[aeiouyáéíóúüàèìòùâêîôû]/i.test(w)).length;
    if (words.length && withVowel / words.length < 0.5) throw new BookParseFailure('garbled');
}
