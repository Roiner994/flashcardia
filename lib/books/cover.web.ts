/** Reduce la portada de un EPUB a ≤ 300×450 en JPEG (base64, sin prefijo). Si no se puede, devuelve null: el libro se sube igual. */
export async function prepareCover(bytes: Uint8Array, mime: string): Promise<string | null> {
    try {
        const bitmap = await createImageBitmap(new Blob([bytes as BlobPart], { type: mime }));
        const scale = Math.min(1, 300 / bitmap.width, 450 / bitmap.height);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const data = canvas.toDataURL('image/jpeg', 0.82).split(',')[1] ?? '';
        return data && data.length <= 140000 ? data : null;
    } catch {
        return null;
    }
}
