// Personalised report copy and the rules that select it (technical architecture - mvp.md, Reports).
import reportEn from '../copy/en/report.json' with { type: 'json' };
import rules from '../rules/report.json' with { type: 'json' };

export interface ReportBlock {
  section: 'summary' | 'perspective' | 'dimensions' | 'align' | 'worth' | 'boundaries' | 'combined';
  title?: string;
  dimension?: string;
  text: string;
}

export const REPORT_COPY_VERSION: string = reportEn.version;
export const REPORT_COPY: Readonly<Record<string, ReportBlock>> = reportEn.blocks as Record<string, ReportBlock>;
export const REPORT_RULES = rules.rules as Readonly<Record<'summary' | 'perspective' | 'dimension' | 'align' | 'worth' | 'boundaries' | 'combined', unknown>>;
export const REPORT_RULES_VERSION: string = rules.version;

/** Section order and headings in the report and its contents rail (Branding wireframe 24). */
export const REPORT_SECTIONS = [
  { id: 'summary', title: 'Overall summary' },
  { id: 'perspective', title: 'Your perspective' },
  { id: 'dimensions', title: 'Six dimensions' },
  { id: 'align', title: 'Where you align' },
  { id: 'worth', title: 'Worth understanding' },
  { id: 'boundaries', title: 'Your boundaries' },
  { id: 'combined', title: 'The combined picture' },
] as const;
