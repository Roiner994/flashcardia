/** Bytes de un archivo de subtítulos → texto. UTF-8 (con o sin BOM), UTF-16LE con BOM y, si no es UTF-8 válido, Windows-1252 (Latin-1). */
const CP1252: Record<number, string> = { 0x80: '€', 0x82: '‚', 0x83: 'ƒ', 0x84: '„', 0x85: '…', 0x86: '†', 0x87: '‡', 0x88: 'ˆ', 0x89: '‰', 0x8a: 'Š', 0x8b: '‹', 0x8c: 'Œ', 0x8e: 'Ž', 0x91: '‘', 0x92: '’', 0x93: '“', 0x94: '”', 0x95: '•', 0x96: '–', 0x97: '—', 0x98: '˜', 0x99: '™', 0x9a: 'š', 0x9b: '›', 0x9c: 'œ', 0x9e: 'ž', 0x9f: 'Ÿ' };

function decodeUtf8(b: Uint8Array, from: number): string | null {
    let out = '';
    let i = from;
    while (i < b.length) {
        const c = b[i];
        if (c < 0x80) {
            out += String.fromCharCode(c);
            i += 1;
            continue;
        }
        const n = c >= 0xf0 && c <= 0xf4 ? 3 : c >= 0xe0 ? 2 : c >= 0xc2 && c < 0xe0 ? 1 : -1;
        if (n < 0 || i + n >= b.length) return null;
        let cp = n === 1 ? c & 0x1f : n === 2 ? c & 0x0f : c & 0x07;
        for (let k = 1; k <= n; k++) {
            const x = b[i + k];
            if (x === undefined || (x & 0xc0) !== 0x80) return null;
            cp = (cp << 6) | (x & 0x3f);
        }
        out += String.fromCodePoint(cp);
        i += n + 1;
    }
    return out;
}

export function decodeText(bytes: Uint8Array): string {
    if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
        let s = '';
        for (let i = 2; i + 1 < bytes.length; i += 2) s += String.fromCharCode(bytes[i] | (bytes[i + 1] << 8));
        return s;
    }
    const start = bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? 3 : 0;
    const utf8 = decodeUtf8(bytes, start);
    if (utf8 !== null) return utf8;
    let s = '';
    for (let i = start; i < bytes.length; i++) s += CP1252[bytes[i]] ?? String.fromCharCode(bytes[i]);
    return s;
}
