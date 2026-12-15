import { strFromU8, unzipSync } from 'fflate';
import { BookParseFailure, finalizeChapters, ParsedChapter } from './splitText';

const ENTITIES: Record<string, string> = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…',
    aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', uuml: 'ü', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ',
};

const decodeEntities = (s: string) =>
    s
        .replace(/&#x([0-9a-f]+);/gi, (_m, h) => safeChar(parseInt(h, 16)))
        .replace(/&#(\d+);/g, (_m, d) => safeChar(parseInt(d, 10)))
        .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name] ?? ENTITIES[name.toLowerCase()] ?? m);

const safeChar = (code: number) => (code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '');

/** XHTML de un capítulo → { título, texto con párrafos separados por línea en blanco }. */
function htmlToText(html: string): { heading: string | null; text: string } {
    const clean = html
        .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
        .replace(/<head[\s\S]*?<\/head>/i, '');
    const headingMatch = clean.match(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/i);
    const heading = headingMatch ? decodeEntities(headingMatch[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim() : null;
    const text = decodeEntities(
        clean
            .replace(/<\/(p|div|h[1-6]|li|blockquote|tr)>|<br\s*\/?>/gi, '\n\n')
            .replace(/<[^>]+>/g, ''),
    )
        .split(/\n[ \t]*\n+/)
        .map((p) => p.replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .join('\n\n');
    return { heading, text };
}

const attr = (tag: string, name: string) => tag.match(new RegExp(`${name}\\s*=\\s*["']([^"']*)["']`, 'i'))?.[1] ?? null;
const SKIP_NAME = /(^|\/)(toc|nav|cover|titlepage|title|copyright|colophon|imprint|licen[cs]e|footnotes?|pg-header|pg-footer)[^/]*$/i;

/** Lee un EPUB: título, autor y los capítulos del spine en orden. */
export interface EpubCover {
    bytes: Uint8Array;
    mime: 'image/jpeg' | 'image/png';
}

/** Busca la imagen de portada en el manifiesto (EPUB 3: properties="cover-image"; EPUB 2: <meta name="cover">). */
function findCover(opf: string, manifest: Map<string, { href: string; type: string; props: string }>, base: string, bytes: Uint8Array): EpubCover | undefined {
    const metaId = (opf.match(/<meta\b[^>]*>/gi) ?? []).map((t) => (attr(t, 'name')?.toLowerCase() === 'cover' ? attr(t, 'content') : null)).find(Boolean);
    const item = [...manifest.values()].find((i) => /\bcover-image\b/.test(i.props)) ?? (metaId ? manifest.get(metaId) : undefined);
    if (!item || !/^image\/(jpeg|png)$/i.test(item.type)) return undefined;
    const names = new Set([base + item.href, item.href]);
    try {
        const found = unzipSync(bytes, { filter: (f) => names.has(f.name) && f.originalSize <= 6_000_000 });
        const data = found[base + item.href] ?? found[item.href];
        if (!data) return undefined;
        return { bytes: data, mime: /png/i.test(item.type) ? 'image/png' : 'image/jpeg' };
    } catch {
        return undefined;
    }
}

export function parseEpub(bytes: Uint8Array): { title?: string; author?: string; cover?: EpubCover; chapters: ParsedChapter[] } {
    let files: Record<string, Uint8Array>;
    try {
        files = unzipSync(bytes, { filter: (f) => !/\.(jpe?g|png|gif|svg|webp|ttf|otf|woff2?|mp3|mp4)$/i.test(f.name) });
    } catch {
        throw new BookParseFailure('bad_format');
    }
    const container = files['META-INF/container.xml'];
    if (!container) throw new BookParseFailure('bad_format');
    if (files['META-INF/encryption.xml']) throw new BookParseFailure('drm');
    const opfPath = strFromU8(container).match(/full-path\s*=\s*["']([^"']+)["']/i)?.[1];
    const opfBytes = opfPath ? files[opfPath] : undefined;
    if (!opfPath || !opfBytes) throw new BookParseFailure('bad_format');
    const opf = strFromU8(opfBytes);
    const base = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';

    const manifest = new Map<string, { href: string; type: string; props: string }>();
    for (const tag of opf.match(/<item\b[^>]*>/gi) ?? []) {
        const id = attr(tag, 'id');
        const href = attr(tag, 'href');
        if (id && href) manifest.set(id, { href: decodeURIComponent(href.split('#')[0]), type: attr(tag, 'media-type') ?? '', props: attr(tag, 'properties') ?? '' });
    }
    const spine = (opf.match(/<itemref\b[^>]*>/gi) ?? []).map((t) => attr(t, 'idref')).filter((x): x is string => !!x);
    if (!spine.length) throw new BookParseFailure('bad_format');

    const meta = (name: string) => {
        const m = opf.match(new RegExp(`<dc:${name}\\b[^>]*>([\\s\\S]*?)</dc:${name}>`, 'i'));
        return m ? decodeEntities(m[1].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim() || undefined : undefined;
    };

    const chapters: ParsedChapter[] = [];
    for (const id of spine) {
        const item = manifest.get(id);
        if (!item || !/x?html/i.test(item.type) || /\bnav\b/.test(item.props) || SKIP_NAME.test(item.href)) continue;
        const data = files[base + item.href] ?? files[item.href];
        if (!data) continue;
        const { heading, text } = htmlToText(strFromU8(data));
        if (!text || /^the project gutenberg (e?book|license)/i.test(heading ?? text)) continue;
        // El título repetido al inicio del cuerpo se quita.
        const body = heading && text.startsWith(heading) ? text.slice(heading.length).replace(/^\s+/, '') : text;
        chapters.push({ title: heading || `Chapter ${chapters.length + 1}`, body });
    }
    return { title: meta('title'), author: meta('creator'), cover: findCover(opf, manifest, base, bytes), chapters: finalizeChapters(chapters) };
}
