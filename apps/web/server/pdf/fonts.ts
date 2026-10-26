import 'server-only';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { Font } from '@react-pdf/renderer';

// Fonts for the couple report PDFs. All from local files (Fontsource, installed with npm): nothing is fetched
// when a PDF is made. Newsreader for headings, Plus Jakarta Sans for text, Noto Sans Devanagari for names and
// words in Devanagari. Plus Jakarta Sans has no Devanagari glyphs, so text is split by script (see pdf-text).
//
// A plain path, not require.resolve: the bundler would otherwise try to bundle every font file. The files ship
// with the PDF routes through outputFileTracingIncludes (next.config.ts). Under tests the working directory is
// the repository root, so both locations are tried.

const roots = [path.join(process.cwd(), 'node_modules'), path.join(process.cwd(), 'apps', 'web', 'node_modules')];
function file(pkg: string, name: string): string {
  for (const r of roots) {
    const p = path.join(r, '@fontsource', pkg, 'files', `${name}.woff`);
    if (existsSync(p)) return p;
  }
  throw new Error(`PDF font missing: @fontsource/${pkg} ${name}`);
}

let registered = false;
export function registerPdfFonts() {
  if (registered) return;
  registered = true;
  Font.register({
    family: 'Newsreader',
    fonts: [
      { src: file('newsreader', 'newsreader-latin-400-normal'), fontWeight: 400 },
      { src: file('newsreader', 'newsreader-latin-500-normal'), fontWeight: 500 },
      { src: file('newsreader', 'newsreader-latin-400-italic'), fontWeight: 400, fontStyle: 'italic' },
    ],
  });
  Font.register({
    family: 'Plus Jakarta Sans',
    fonts: [
      { src: file('plus-jakarta-sans', 'plus-jakarta-sans-latin-400-normal'), fontWeight: 400 },
      { src: file('plus-jakarta-sans', 'plus-jakarta-sans-latin-600-normal'), fontWeight: 600 },
      { src: file('plus-jakarta-sans', 'plus-jakarta-sans-latin-700-normal'), fontWeight: 700 },
    ],
  });
  Font.register({
    family: 'Noto Sans Devanagari',
    fonts: [
      { src: file('noto-sans-devanagari', 'noto-sans-devanagari-devanagari-400-normal'), fontWeight: 400 },
      { src: file('noto-sans-devanagari', 'noto-sans-devanagari-devanagari-600-normal'), fontWeight: 500 },
      { src: file('noto-sans-devanagari', 'noto-sans-devanagari-devanagari-600-normal'), fontWeight: 600 },
      { src: file('noto-sans-devanagari', 'noto-sans-devanagari-devanagari-700-normal'), fontWeight: 700 },
    ],
  });
  Font.registerHyphenationCallback((w) => [w]);
}
