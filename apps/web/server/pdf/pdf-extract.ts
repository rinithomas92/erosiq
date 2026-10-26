// Test support: read a PDF back with pdf.js (a dev dependency; nothing here runs in the app).
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

export interface PdfFacts {
  pages: string[];
  /** Per page: text items with their position and size, in reading order. */
  items: { page: number; str: string; x: number; y: number; h: number }[];
  /** Raw font info from the file: embedded font programs and any unembedded standard fonts. */
  fonts: { embedded: number; names: string[]; unembeddedStandard: string[] };
  meta: { title: string | null };
}

export async function readPdf(bytes: Uint8Array): Promise<PdfFacts> {
  const task = getDocument({ data: new Uint8Array(bytes), useSystemFonts: false, verbosity: 0 });
  const doc = await task.promise;
  const pages: string[] = [];
  const items: PdfFacts['items'] = [];
  const usedFonts = new Set<string>();
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    await page.getOperatorList(); // loads the fonts, so their real names can be read
    const tc = await page.getTextContent();
    const strs: string[] = [];
    for (const it of tc.items) {
      if (!('str' in it)) continue;
      if (it.str.trim()) {
        try {
          usedFonts.add(String(page.commonObjs.get(it.fontName).name));
        } catch {
          /* font object not resolved: ignored */
        }
      }
      strs.push(it.str);
      items.push({ page: i, str: it.str, x: it.transform[4]!, y: it.transform[5]!, h: it.height });
    }
    pages.push(strs.join(' ').replace(/\s+/g, ' ').trim());
  }
  const info = (await doc.getMetadata()).info as { Title?: string };
  const raw = Buffer.from(bytes).toString('latin1');
  const names = [...new Set([...raw.matchAll(/\/BaseFont\s*\/([A-Za-z0-9+\-_]+)/g)].map((m) => m[1]!))];
  const embedded = (raw.match(/\/FontFile[23]?\b/g) ?? []).length;
  // Only fonts that actually draw text count: an unused standard-font entry is harmless.
  const unembeddedStandard = [...usedFonts].filter((n) => /^(Helvetica|Times|Courier|Symbol|ZapfDingbats)/.test(n.replace(/^[A-Z]{6}\+/, '')));
  await task.destroy();
  return { pages, items, fonts: { embedded, names: [...new Set([...names, ...usedFonts])], unembeddedStandard }, meta: { title: info.Title ?? null } };
}
