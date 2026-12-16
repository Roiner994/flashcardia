// Genera los archivos de prueba de la subida de libros en scripts/fixtures/books/ (EPUB, TXT y PDF chicos, escritos a mano).
// Uso: node scripts/make-book-fixtures.mjs
import { zipSync, strToU8 } from 'fflate';
import { mkdirSync, writeFileSync } from 'node:fs';

const out = new URL('./fixtures/books/', import.meta.url);
mkdirSync(out, { recursive: true });
const save = (name, data) => writeFileSync(new URL(name, out), data);

const SENTENCES = [
  'The old clock on the wall struck nine and the whole house became quiet.',
  'Maria opened the window and listened to the rain falling on the street.',
  'She had been waiting for this letter for almost three weeks.',
  'Her brother, who never liked to wait, was already reading the newspaper.',
  'Nobody in the village could remember a colder or longer winter than this one.',
  'They decided to walk to the market together and buy bread, cheese and fresh apples.',
];
const paragraph = (n, len = 420) => {
  let s = '';
  for (let i = 0; s.length < len; i++) s += SENTENCES[(n + i) % SENTENCES.length] + ' ';
  return s.trim();
};

// ---- EPUB ----
const xhtml = (title, paragraphs) => `<?xml version="1.0" encoding="utf-8"?>\n<html xmlns="http://www.w3.org/1999/xhtml"><head><title>${title}</title></head><body><h2>${title}</h2>${paragraphs.map((p) => `<p>${p}</p>`).join('\n')}</body></html>`;
const PNG_1X1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
function epub({ drm = false, cover = false } = {}) {
  const files = {
    mimetype: [strToU8('application/epub+zip'), { level: 0 }],
    'META-INF/container.xml': strToU8('<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'),
    'OEBPS/content.opf': strToU8(`<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Tiny Tale</dc:title><dc:creator>A. Writer</dc:creator></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="c1" href="ch1.xhtml" media-type="application/xhtml+xml"/><item id="c2" href="ch2.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="nav"/><itemref idref="c1"/><itemref idref="c2"/></spine></package>`),
    'OEBPS/nav.xhtml': strToU8('<html><body><nav><ol><li>Chapter One</li><li>Chapter Two</li></ol></nav></body></html>'),
    'OEBPS/ch1.xhtml': strToU8(xhtml('Chapter One', [paragraph(0), paragraph(1), 'Caf&eacute; &amp; &#8220;quotes&#8221; &mdash; done.'])),
    'OEBPS/ch2.xhtml': strToU8(xhtml('Chapter Two', [paragraph(2), paragraph(3)])),
  };
  if (cover) {
    files['OEBPS/content.opf'] = strToU8(`<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="2.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Tiny Tale</dc:title><dc:creator>A. Writer</dc:creator><meta name="cover" content="cover-img"/></metadata><manifest><item id="cover-img" href="images/cover%20art.png" media-type="image/png"/><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="c1" href="ch1.xhtml" media-type="application/xhtml+xml"/><item id="c2" href="ch2.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="nav"/><itemref idref="c1"/><itemref idref="c2"/></spine></package>`);
    files['OEBPS/images/cover art.png'] = [new Uint8Array(PNG_1X1), { level: 0 }];
  }
  if (drm) files['META-INF/encryption.xml'] = strToU8('<encryption xmlns="urn:oasis:names:tc:opendocument:xmlns:container"/>');
  return zipSync(files);
}
save('tiny.epub', epub());
save('drm.epub', epub({ drm: true }));
save('cover.epub', epub({ cover: true }));
save('notabook.epub', Buffer.from('This is plain text that only pretends to be an EPUB file. '.repeat(10)));

// ---- TXT ----
save('tiny.txt', [1, 2, 3].map((n) => `Chapter ${n}\n\n${paragraph(n)}\n\n${paragraph(n + 1)}`).join('\n\n') + '\n');
save('noheadings.txt', Array.from({ length: 30 }, (_, i) => paragraph(i)).join('\n\n') + '\n');
let seed = 12345; // bytes al azar con semilla fija: «texto» ilegible
save('garbled.txt', Buffer.from(Array.from({ length: 3000 }, () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 16) & 0xff)));

// ---- PDF (a mano: catálogo, páginas, fuente Helvetica y xref) ----
function pdf(pages) {
  const objs = [];
  const add = (body) => objs.push(body) && objs.length;
  const catalog = add('<< /Type /Catalog /Pages 2 0 R >>');
  const kids = pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ');
  add(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  pages.forEach((lines, i) => {
    const content = lines.length
      ? `BT /F1 12 Tf 14 TL 50 740 Td ${lines.map((l) => `(${l.replace(/[()\\]/g, '\\$&')}) Tj T*`).join(' ')} ET`
      : '0.8 g 50 600 400 100 re f';
    add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${5 + i * 2} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`);
    add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  });
  let doc = '%PDF-1.4\n';
  const offsets = [];
  objs.forEach((body, i) => { offsets.push(doc.length); doc += `${i + 1} 0 obj\n${body}\nendobj\n`; });
  const xref = doc.length;
  doc += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(doc, 'latin1');
}
const pageLines = (p) => Array.from({ length: 8 }, (_, i) => `This is line ${p * 8 + i + 1} of the tiny test book and it has enough words to read.`);
save('tiny.pdf', pdf([pageLines(0), pageLines(1)]));
save('scanned.pdf', pdf([[]]));
console.log('Fixtures escritos en scripts/fixtures/books/');
