import 'server-only';
import { CUSTOM_IMPORTANCE, type CustomFormat } from '@erosiq/content';
import type { CustomQuestionRow, CustomQuestionWrite } from '@/server/db/queries/custom-questions';
import { decryptField, encryptField } from '@/server/crypto';

// Custom questions as the author edits them ↔ stored rows. The wording (question text, option labels and
// scale end labels) is encrypted together in text_enc; only structural codes are stored in the clear.

export type ChoiceFit = 'ideal' | 'acceptable' | 'not';
export type ScaleDirection = 'at_least' | 'about' | 'at_most';
export type ImportanceCode = (typeof CUSTOM_IMPORTANCE)[number]['code'];

export type CustomQuestionDraft =
  | { format: 'yes_no'; text: string; acceptable: 'yes' | 'no'; importance: ImportanceCode; isLimit: boolean }
  | { format: 'single_choice'; text: string; choices: string[]; fits: ChoiceFit[]; importance: ImportanceCode; isLimit: boolean }
  | { format: 'scale'; text: string; low: string; high: string; direction: ScaleDirection; level: number; importance: ImportanceCode; isLimit: boolean }
  | { format: 'free_text'; text: string };

export type CustomQuestionView = CustomQuestionDraft & { lineageId: string };

const importanceValue = (code: string) => CUSTOM_IMPORTANCE.find((x) => x.code === code)?.value ?? 0.5;
const importanceCode = (v: number): ImportanceCode => CUSTOM_IMPORTANCE.reduce((best, x) => (Math.abs(x.value - v) < Math.abs(best.value - v) ? x : best)).code;

export function toWrite(d: CustomQuestionDraft): CustomQuestionWrite {
  const base = { direction: null, isLimit: false, importance: 0.5 } as const;
  switch (d.format) {
    case 'yes_no': {
      const { enc, keyVersion } = encryptField(JSON.stringify({ text: d.text }));
      return { ...base, textEnc: enc, keyVersion, format: 'yes_no', options: null, acceptable: d.acceptable, importance: importanceValue(d.importance), isLimit: d.isLimit };
    }
    case 'single_choice': {
      const { enc, keyVersion } = encryptField(JSON.stringify({ text: d.text, choices: d.choices }));
      const codes = d.choices.map((_, i) => `o${i + 1}`);
      return {
        ...base,
        textEnc: enc,
        keyVersion,
        format: 'single_choice',
        options: codes,
        acceptable: Object.fromEntries(codes.map((c, i) => [c, d.fits[i] ?? 'not'])),
        importance: importanceValue(d.importance),
        isLimit: d.isLimit,
      };
    }
    case 'scale': {
      const { enc, keyVersion } = encryptField(JSON.stringify({ text: d.text, low: d.low, high: d.high }));
      const level = (d.level - 1) / 4;
      return {
        ...base,
        textEnc: enc,
        keyVersion,
        format: 'scale',
        options: { points: 5 },
        acceptable: { direction: d.direction, level },
        direction: d.direction,
        importance: importanceValue(d.importance),
        isLimit: d.isLimit,
      };
    }
    case 'free_text': {
      const { enc, keyVersion } = encryptField(JSON.stringify({ text: d.text }));
      return { ...base, textEnc: enc, keyVersion, format: 'free_text', options: null, acceptable: null };
    }
  }
}

export function toView(r: CustomQuestionRow): CustomQuestionView {
  const w = JSON.parse(decryptField(r.textEnc, r.keyVersion)) as { text: string; choices?: string[]; low?: string; high?: string };
  const importance = importanceCode(r.importance);
  const format = r.format as CustomFormat;
  if (format === 'yes_no') return { lineageId: r.lineageId, format, text: w.text, acceptable: r.acceptable === 'no' ? 'no' : 'yes', importance, isLimit: r.isLimit };
  if (format === 'single_choice') {
    const codes = (r.options as string[]) ?? [];
    const fit = (r.acceptable ?? {}) as Record<string, ChoiceFit>;
    return { lineageId: r.lineageId, format, text: w.text, choices: w.choices ?? [], fits: codes.map((c) => fit[c] ?? 'not'), importance, isLimit: r.isLimit };
  }
  if (format === 'scale') {
    const a = (r.acceptable ?? {}) as { direction?: ScaleDirection; level?: number };
    return {
      lineageId: r.lineageId,
      format,
      text: w.text,
      low: w.low ?? '',
      high: w.high ?? '',
      direction: a.direction ?? 'about',
      level: Math.round((a.level ?? 0.5) * 4) + 1,
      importance,
      isLimit: r.isLimit,
    };
  }
  return { lineageId: r.lineageId, format: 'free_text', text: w.text };
}
