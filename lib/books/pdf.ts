import { BookParseFailure } from './splitText';

/** En el móvil no se leen PDF (pdf.js no entra al paquete nativo): mensaje claro. */
export async function extractPdfText(_bytes: Uint8Array): Promise<string[]> {
    throw new BookParseFailure('pdf_web_only');
}
