import { BookParseFailure } from './splitText';

/** Texto de un PDF, una cadena por página (solo web: pdf.js se baja la primera vez que se sube un PDF). */
export async function extractPdfText(bytes: Uint8Array): Promise<string[]> {
    try {
        const { getDocumentProxy, extractText } = await import('unpdf');
        const doc = await getDocumentProxy(bytes);
        const { text } = await extractText(doc, { mergePages: false });
        return text;
    } catch {
        throw new BookParseFailure('bad_format');
    }
}
