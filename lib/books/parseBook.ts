import { prepareCover } from './cover';
import { parseEpub } from './epub';
import { extractPdfText } from './pdf';
import { BookParseFailure, checkText, finalizeChapters, MAX_FILE_BYTES, normalizeText, ParsedChapter, splitChapters } from './splitText';

export interface BookFile {
    name: string;
    size: number;
    bytes: () => Promise<Uint8Array>;
}

export interface ParsedBook {
    title: string;
    author: string;
    format: 'epub' | 'txt' | 'pdf';
    chapters: ParsedChapter[];
    /** Portada del EPUB ya reducida (JPEG/PNG en base64), si la trae. */
    cover?: string | null;
}

const baseName = (name: string) => name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim().slice(0, 120);
const partTitle = (n: number) => `Part ${n}`;

/** Páginas de un PDF → texto con párrafos: una línea corta que cierra frase corta el párrafo. */
function pagesToText(pages: string[]): string {
    return pages
        .map((page) => {
            const lines = page.split('\n').map((l) => l.trim()).filter((l) => l && !/^\d{1,4}$/.test(l));
            if (!lines.length) return '';
            const lengths = lines.map((l) => l.length).sort((a, b) => a - b);
            const median = lengths[Math.floor(lengths.length / 2)] || 1;
            let out = '';
            lines.forEach((line, i) => {
                out += line;
                const last = i === lines.length - 1;
                if (last) return;
                if (/[.!?:"”']$/.test(line) && line.length < median * 0.8) out += '\n\n';
                else out += line.endsWith('-') ? '' : ' ';
                if (line.endsWith('-')) out = out.slice(0, -1);
            });
            return out;
        })
        .filter(Boolean)
        .join('\n\n');
}

/** Lee un EPUB, TXT o PDF y lo parte en capítulos. Lanza BookParseFailure con un código que la pantalla sabe explicar. */
export async function parseBook(file: BookFile): Promise<ParsedBook> {
    const ext = file.name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1];
    if (ext !== 'epub' && ext !== 'txt' && ext !== 'pdf') throw new BookParseFailure('unsupported');
    if (file.size > MAX_FILE_BYTES) throw new BookParseFailure('too_large');
    const bytes = await file.bytes();
    if (bytes.byteLength > MAX_FILE_BYTES) throw new BookParseFailure('too_large');

    if (ext === 'epub') {
        const epub = parseEpub(bytes);
        checkText(epub.chapters.map((c) => c.body).join('\n\n'));
        const cover = epub.cover ? await prepareCover(epub.cover.bytes, epub.cover.mime) : null;
        return { title: epub.title || baseName(file.name), author: epub.author ?? '', format: 'epub', chapters: epub.chapters, cover };
    }

    let raw: string;
    if (ext === 'pdf') {
        raw = pagesToText(await extractPdfText(bytes));
    } else {
        raw = new TextDecoder('utf-8').decode(bytes);
        // Mucho «�» = no era UTF-8: se reintenta como Windows-1252.
        if ((raw.match(/�/g) ?? []).length > raw.length * 0.01) raw = new TextDecoder('windows-1252').decode(bytes);
    }
    const text = normalizeText(raw);
    checkText(text);
    return { title: baseName(file.name), author: '', format: ext, chapters: finalizeChapters(splitChapters(text, partTitle)) };
}
