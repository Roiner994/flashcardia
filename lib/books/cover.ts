const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function toBase64(bytes: Uint8Array): string {
    let out = '';
    for (let i = 0; i < bytes.length; i += 3) {
        const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
        out += ALPHABET[(n >> 18) & 63] + ALPHABET[(n >> 12) & 63] + (i + 1 < bytes.length ? ALPHABET[(n >> 6) & 63] : '=') + (i + 2 < bytes.length ? ALPHABET[n & 63] : '=');
    }
    return out;
}

/** En el teléfono no hay lienzo para reducir la imagen: se manda tal cual si ya es chica (≤ 100 KB); si no, el libro va sin portada. */
export async function prepareCover(bytes: Uint8Array, _mime: string): Promise<string | null> {
    return bytes.length > 0 && bytes.length <= 100000 ? toBase64(bytes) : null;
}
