/** Limpieza de un cue (S-1) y palabras comparables entre lo oído y lo escrito. */
const ENTITIES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };

export function cleanCueText(raw: string): string {
    const lines = raw.split('\n').map((l) =>
        l
            .replace(/^\s*-\s*/, '')
            .replace(/^\s*[A-Z][A-Z0-9 .'\-]{1,24}:\s*/, ''),
    );
    let t = lines.join(' ');
    t = t
        .replace(/<[^>]+>/g, '')
        .replace(/\{\\[^}]*\}/g, '')
        .replace(/\[[^\]]*\]/g, '')
        .replace(/\([^)]*\)/g, '')
        .replace(/[♪♫#]/g, '')
        .replace(/&(amp|lt|gt|quot|nbsp|#39);/g, (m) => ENTITIES[m] ?? m);
    return t.replace(/\s+/g, ' ').trim();
}

const NUMBERS: Record<string, string> = { '0': 'zero', '1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five', '6': 'six', '7': 'seven', '8': 'eight', '9': 'nine', '10': 'ten', '11': 'eleven', '12': 'twelve', '13': 'thirteen', '14': 'fourteen', '15': 'fifteen', '16': 'sixteen', '17': 'seventeen', '18': 'eighteen', '19': 'nineteen', '20': 'twenty', '30': 'thirty', '40': 'forty', '50': 'fifty', '100': 'hundred' };

export function tokenize(text: string): string[] {
    const t = text
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[’‘]/g, "'")
        .replace(/\balright\b/g, 'all right')
        .replace(/\bok\b/g, 'okay')
        .replace(/[^a-z0-9']+/g, ' ');
    return t
        .split(' ')
        .map((w) => w.replace(/^'+|'+$/g, ''))
        .filter(Boolean)
        .map((w) => NUMBERS[w] ?? w);
}
