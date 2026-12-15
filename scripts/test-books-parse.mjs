// Prueba del lector de archivos de libros (lib/books/*) con Node, sin runner nuevo:
// transpila los .ts con `typescript` (ya es devDependency) y corre los casos sobre scripts/fixtures/books/.
// Uso: node scripts/test-books-parse.mjs
import ts from 'typescript';
import { mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const src = new URL('../lib/books/', import.meta.url);
const cache = new URL('../node_modules/.cache/books-test/', import.meta.url);
mkdirSync(cache, { recursive: true });
for (const file of readdirSync(src).filter((f) => f.endsWith('.ts'))) {
  if (file === 'pdf.ts' || file === 'cover.ts') continue; // las versiones nativas (pdf_web_only; portada sin lienzo)
  const name = file === 'pdf.web.ts' ? 'pdf' : file === 'cover.web.ts' ? 'cover' : file.replace(/\.ts$/, '');
  const js = ts.transpileModule(readFileSync(new URL(file, src), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  writeFileSync(new URL(`${name}.mjs`, cache), js.replace(/from ["']\.\/(\w+)["']/g, 'from "./$1.mjs"'));
}
const { parseBook } = await import(new URL('parseBook.mjs', cache));
const { parseEpub } = await import(new URL('epub.mjs', cache));
const { finalizeChapters, MAX_FILE_BYTES } = await import(new URL('splitText.mjs', cache));
const fx = (name) => {
  const buf = readFileSync(new URL(`./fixtures/books/${name}`, import.meta.url));
  return { name, size: buf.length, bytes: async () => new Uint8Array(buf) };
};
let ok = 0, fail = 0;
const check = (name, pass, extra = '') => { pass ? ok++ : fail++; console.log(`${pass ? 'OK  ' : 'FAIL'} ${name}${extra ? ' -> ' + extra : ''}`); };
const code = async (p) => { try { await p; return 'ok'; } catch (e) { return e.code ?? e.message; } };

const epub = await parseBook(fx('tiny.epub'));
check('tiny.epub → 2 capítulos con título, autor y sin la navegación', epub.chapters.length === 2 && epub.chapters[0].title === 'Chapter One' && epub.title === 'Tiny Tale' && epub.author === 'A. Writer' && epub.format === 'epub', JSON.stringify(epub.chapters.map((c) => c.title)));
check('tiny.epub decodifica entidades y quita el título repetido', epub.chapters[0].body.includes('Café & “quotes” — done.') && !epub.chapters[0].body.startsWith('Chapter One'));
check('drm.epub → drm', (await code(parseBook(fx('drm.epub')))) === 'drm');
check('notabook.epub → bad_format', (await code(parseBook(fx('notabook.epub')))) === 'bad_format');
const withCover = parseEpub(new Uint8Array(readFileSync(new URL('./fixtures/books/cover.epub', import.meta.url))));
check('cover.epub → trae la portada (png) aunque el href tenga espacios', withCover.cover?.mime === 'image/png' && withCover.cover.bytes.length > 50 && withCover.cover.bytes[1] === 0x50 && withCover.chapters.length === 2);
check('tiny.epub sin portada → sin imagen', parseEpub(new Uint8Array(readFileSync(new URL('./fixtures/books/tiny.epub', import.meta.url)))).cover === undefined);
const txt = await parseBook(fx('tiny.txt'));
check('tiny.txt → 3 capítulos por encabezados', txt.chapters.length === 3 && txt.chapters[1].title === 'Chapter 2' && txt.format === 'txt', JSON.stringify(txt.chapters.map((c) => c.title)));
const flat = await parseBook(fx('noheadings.txt'));
check('noheadings.txt → partes de ~4.000 caracteres', flat.chapters.length >= 3 && flat.chapters.every((c) => c.body.length >= 3000 && c.body.length <= 6000) && flat.chapters[0].title === 'Part 1', flat.chapters.map((c) => c.body.length).join(','));
check('garbled.txt → garbled', (await code(parseBook(fx('garbled.txt')))) === 'garbled');
const pdf = await parseBook(fx('tiny.pdf'));
check('tiny.pdf → texto con «line 1»', pdf.format === 'pdf' && pdf.chapters.map((c) => c.body).join(' ').includes('line 1 '), pdf.chapters.length + ' cap');
check('scanned.pdf → no_text', (await code(parseBook(fx('scanned.pdf')))) === 'no_text');
let read = false;
check('un archivo de 16 MB → too_large sin leerlo', (await code(parseBook({ name: 'big.txt', size: MAX_FILE_BYTES + 1, bytes: async () => { read = true; return new Uint8Array(); } }))) === 'too_large' && !read);
check('extensión desconocida → unsupported', (await code(parseBook({ name: 'a.docx', size: 10, bytes: async () => new Uint8Array() }))) === 'unsupported');
const big = finalizeChapters([{ title: 'Long', body: Array.from({ length: 90 }, (_, i) => `Paragraph ${i}. ` + 'word '.repeat(95)).join('\n\n') }]);
check('un capítulo de ~45.000 caracteres → 3 partes «(1/3)»', big.length === 3 && big[0].title === 'Long (1/3)' && big.every((c) => c.body.length <= 20000), big.map((c) => c.body.length).join(','));
const tiny = finalizeChapters([{ title: 'a', body: 'x'.repeat(50) }, { title: 'b', body: 'y'.repeat(300) }]);
check('un capítulo de menos de 200 caracteres se une al siguiente', tiny.length === 1 && tiny[0].title === 'b' && tiny[0].body.startsWith('xxx'));
console.log(`\n${ok} OK, ${fail} fallos`);
process.exit(fail ? 1 : 0);
