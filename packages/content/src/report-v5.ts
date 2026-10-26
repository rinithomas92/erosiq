// v5 free result and detailed report copy (ErosIQ_Detailed_Report_Template_v1 §4): fixed, keyed blocks.
import copyEn from '../copy/en/report-v5.json' with { type: 'json' };

const { $comment: _c, ...copy } = copyEn;
export const REPORT_V5 = copy;
export const REPORT_V5_VERSION: string = copyEn.version;

/** Fills {slot} placeholders from fixed values (names, counts); never free text from a partner. */
export function fillCopy(text: string, vars: Record<string, string | number> = {}): string {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** Readable name for any facet id, including Partner Needs rows and routed 12.7 criteria. */
export function facetDisplayName(facet: string, rowLabel?: (item: '14.1' | '12.7', row: string) => string | undefined): string {
  const names = copy.facetName as Record<string, string>;
  if (names[facet]) return names[facet];
  const pn = /^pn(\d+)$/.exec(facet);
  if (pn) return rowLabel?.('14.1', pn[1]!) ?? `Quality ${pn[1]}`;
  const b = /^boundary_([a-m])$/.exec(facet);
  if (b) return rowLabel?.('12.7', b[1]!) ?? 'One of your boundaries';
  return facet;
}
