import 'server-only';
import { ASSESSMENT_ITEM_IDS, item, type AnswerVal, type Answers } from '@/lib/assessment/flow';
import type { DraftWrite, ResponseRow, Severity, SpecialCode, VersionContents } from '@/server/db/queries/assessment';
import { decryptField, encryptField } from '@/server/crypto';

// Stored rows ↔ the editor's answers. Every incoming answer is checked against the generated item bank, so
// only real option codes for real items (and rows) ever reach the database.

export const SEVERITY_BY_CODE: Record<string, Severity> = {
  'doesnt-matter-to-me': 'DOESNT_MATTER',
  'prefer-this': 'PREFER',
  'very-important': 'VERY_IMPORTANT',
  'non-negotiable': 'NON_NEGOTIABLE',
};
const CODE_BY_SEVERITY = Object.fromEntries(Object.entries(SEVERITY_BY_CODE).map(([c, s]) => [s, c])) as Record<Severity, string>;

const MAX_TEXT = 2000;

/** Splits "12.7.a" into item "12.7" and row "a" (item ids contain dots, so match known ids). */
export function parseKey(key: string): { itemId: string; rowKey: string } | null {
  if (ASSESSMENT_ITEM_IDS.has(key)) return { itemId: key, rowKey: '' };
  for (let i = key.lastIndexOf('.'); i > 0; i = key.lastIndexOf('.', i - 1)) {
    const id = key.slice(0, i);
    if (ASSESSMENT_ITEM_IDS.has(id)) return { itemId: id, rowKey: key.slice(i + 1) };
  }
  return null;
}

export function toAnswers(c: VersionContents | null): Answers {
  const out: Record<string, AnswerVal> = {};
  if (!c) return out;
  for (const r of c.responses) {
    const key = r.rowKey ? `${r.itemId}.${r.rowKey}` : r.itemId;
    if (r.valueEnc && r.keyVersion) out[key] = { text: decryptField(r.valueEnc, r.keyVersion) };
    else if (Array.isArray(r.value)) out[key] = r.value;
    else if (typeof r.value === 'string') out[key] = r.value;
    else if (r.code) out[key] = r.code;
  }
  for (const [row, code] of Object.entries(c.priorities)) out[`15.1.${row}`] = code;
  for (const b of c.boundaries) out[`12.7.${b.rowKey}`] = CODE_BY_SEVERITY[b.severity];
  return out;
}

export interface IncomingAnswer {
  key: string;
  value: string | readonly string[] | null;
  text?: string | null | undefined;
  ms?: number | null | undefined;
}

export class InvalidAnswer extends Error {}

/** Validates one autosave batch and routes it to responses, priorities or boundaries. */
export function toDraftWrite(batch: readonly IncomingAnswer[]): DraftWrite {
  const w: DraftWrite = { upserts: [], deletes: [], priorities: {}, boundaries: {} };
  for (const a of batch) {
    const k = parseKey(a.key);
    if (!k) throw new InvalidAnswer(`unknown answer key ${a.key}`);
    const it = item(k.itemId);
    const ms = typeof a.ms === 'number' && Number.isInteger(a.ms) && a.ms >= 0 && a.ms <= 3_600_000 ? a.ms : null;
    const clear = a.value === null && !a.text?.trim();

    if (it.format === 'MX') {
      if (!it.rows?.some((r) => r.key === k.rowKey)) throw new InvalidAnswer(`unknown row ${a.key}`);
      if (!clear && (typeof a.value !== 'string' || !it.options.some((o) => o.code === a.value))) throw new InvalidAnswer(`bad option for ${a.key}`);
      const code = clear ? null : (a.value as string);
      if (it.id === '15.1') {
        w.priorities[k.rowKey] = code;
      } else if (it.id === '12.7') {
        w.boundaries[k.rowKey] = code ? SEVERITY_BY_CODE[code]! : null;
        // A new non-negotiable needs a fresh 15.2 confirmation.
        if (code === 'non-negotiable') w.deletes.push({ itemId: '15.2', rowKey: 'non-negotiables' });
      } else if (clear) {
        w.deletes.push(k);
      } else {
        w.upserts.push(row(k, code, it.options.find((o) => o.code === code)?.special ?? null, ms));
      }
      continue;
    }
    if (it.format === 'CONF') {
      const part = it.parts?.find((p) => p.key === k.rowKey);
      if (!part) throw new InvalidAnswer(`unknown part ${a.key}`);
      if (clear) w.deletes.push(k);
      else if (typeof a.value === 'string' && part.options.some((o) => o.code === a.value)) w.upserts.push(row(k, a.value, null, ms));
      else throw new InvalidAnswer(`bad option for ${a.key}`);
      continue;
    }
    if (k.rowKey) throw new InvalidAnswer(`item ${it.id} has no rows`);
    if (clear) {
      w.deletes.push(k);
      continue;
    }
    if (it.format === 'TXT') {
      const text = (a.text ?? '').trim();
      if (text.length > MAX_TEXT) throw new InvalidAnswer('text too long');
      const { enc, keyVersion } = encryptField(text);
      w.upserts.push({ ...k, value: null, code: null, valueEnc: enc, keyVersion, responseMs: ms });
      continue;
    }
    if (it.format === 'MS') {
      const picks = Array.isArray(a.value) ? [...new Set(a.value as readonly string[])] : null;
      if (!picks || !picks.length || !picks.every((c) => it.options.some((o) => o.code === c))) throw new InvalidAnswer(`bad options for ${a.key}`);
      const exclusive = picks.filter((c) => it.options.find((o) => o.code === c)?.exclusive);
      if (exclusive.length && picks.length > 1) throw new InvalidAnswer(`${exclusive[0]} must be chosen alone`);
      const special = picks.length === 1 ? (it.options.find((o) => o.code === picks[0])?.special ?? null) : null;
      w.upserts.push(row(k, picks, special, ms));
      continue;
    }
    const opt = typeof a.value === 'string' ? it.options.find((o) => o.code === a.value) : undefined;
    if (!opt) throw new InvalidAnswer(`bad option for ${a.key}`);
    w.upserts.push(row(k, opt.code, opt.special, ms));
  }
  return w;
}

function row(k: { itemId: string; rowKey: string }, value: string | string[] | null, code: SpecialCode | null, ms: number | null): ResponseRow {
  return { itemId: k.itemId, rowKey: k.rowKey, value, code, valueEnc: null, keyVersion: null, responseMs: ms };
}
