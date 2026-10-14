// Pure CSV -> ItemDef parser for the v2.1 item bank. No I/O here so it can be unit-tested.
// Rules follow Mathematical Architecture v4 ("Response normalisation", "Special response codes")
// and docs/decisions.md D-004..D-006.
import { parse } from 'csv-parse/sync';
import type {
  ItemDef,
  ItemFormat,
  ItemOption,
  ItemRow,
  ItemStage,
  SpecialCode,
} from '@erosiq/content/item-types';

const FORMATS: readonly ItemFormat[] = ['A', 'B', 'C', 'BP', 'F', 'L', 'MX', 'MS', 'D', 'CONF', 'TXT'];
const STAGES: readonly ItemStage[] = ['Core', 'Branched', 'Depth', 'Session'];

/** Agreement (5) labels, as drawn in Branding wireframe 10 ("Assessment question"). */
export const AGREEMENT_LABELS = ['Strongly disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly agree'];

/** "Same N options" references resolved to the item they repeat (target item -> self item). */
const SAME_AS: Record<string, string> = {
  '2.17': '2.16',
  '3.6': '3.5',
  '3.8': '3.7',
  '5.2': '5.1',
  '7.2': '7.1',
  '7.4': '7.3',
  '8.2': '8.1',
  '9.5': '9.4',
  '11.5': '11.2',
  D7: 'D6',
};

/** Couple-arrangement items where a "no preference" answer is a wildcard (Math v4 special codes). */
const WILDCARD_ITEMS = new Set(['6.7', '6.8', '8.8', '9.10', '10.3', '11.10']);
/** Items whose "Unsure" / "Not sure" option is the UNSURE code (Math v4: "9.2, 10.1 and similar"). */
const UNSURE_ITEMS = new Set(['9.2', '10.1']);

/** Conflict-needs (5.12) row keys, matching the reference engine's `5.12.<key>` names. */
const CONFLICT_NEED_KEYS = ['calm', 'reassure', 'space', 'direct', 'account', 'solution', 'understood'];

/** C-format items scored on an ordered scale (operators FUL-*, SIM-*, DISC-A); others are categorical. */
const ORDERED_OPERATOR = /FUL-|SIM-O|SIM-W|DISC-A/;

export interface CsvRecord {
  v2_id: string;
  section: string;
  section_name: string;
  stage: string;
  text: string;
  format: string;
  options: string;
  role: string;
  facet: string;
  dimension: string;
  operator: string;
  weight_class: string;
  keying: string;
  compares_against: string;
  skippable: string;
  matrix_rows: string;
}

export function slug(label: string): string {
  return label
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function specialFor(itemId: string, label: string): SpecialCode | null {
  if (/^Prefer not to (say|answer)$/i.test(label)) return 'PNS';
  if (/^(Unsure|Not sure)$/i.test(label) && UNSURE_ITEMS.has(itemId)) return 'UNSURE';
  if (/^(No strong preference|I don't have a strong preference|I don't have a preference|I'm open to any of these|No fixed timeline)$/i.test(label)) {
    return WILDCARD_ITEMS.has(itemId) ? 'WILD' : 'NSP';
  }
  return null;
}

function buildOptions(itemId: string, labels: (string | null)[], ordered: boolean): ItemOption[] {
  const specials = labels.map((l) => (l === null ? null : specialFor(itemId, l)));
  const baseCount = specials.filter((s) => s === null || s === 'UNSURE').length;
  let ordinal = 0;
  return labels.map((label, i) => {
    const special = specials[i] ?? null;
    // UNSURE keeps its place on the scale (9.2 matrix column) but carries no value.
    const isBase = special === null || special === 'UNSURE';
    const ord = isBase ? ordinal++ : null;
    const value = ordered && special === null && ord !== null && baseCount > 1 ? ord / (baseCount - 1) : null;
    return {
      code: special ?? (label === null ? `p${i + 1}` : slug(label)),
      label,
      ordinal: ord,
      value,
      special,
      exclusive: label !== null && /^(None of these|Prefer not to answer)$/i.test(label),
    };
  });
}

function splitList(s: string): string[] {
  return s
    .split(' / ')
    .map((x) => x.trim())
    .filter(Boolean);
}

/** "Very gentle ... Very direct (5 points)" -> anchors. */
function anchorsFrom(s: string): [string, string] | null {
  const m = /^(.+?)\s*\.\.\.\s*(.+?)(?:\s*\(\d+ points\))?$/.exec(s.trim());
  return m ? [m[1]!.trim(), m[2]!.trim()] : null;
}

function parseRows(itemId: string, raw: string): ItemRow[] {
  const parts = raw
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.map((part, i) => {
    const [labelRaw, routesRaw] = part.split(/\s*->\s*/, 2) as [string, string | undefined];
    const attention = /^\[Attention check\]\s*For this row, please choose '([^']+)'/.exec(labelRaw);
    let label = labelRaw.trim();
    let key: string;
    if (attention) {
      key = 'attention';
      label = labelRaw.replace(/^\[Attention check\]\s*/, '').trim();
    } else if (itemId === '5.12') {
      key = CONFLICT_NEED_KEYS[i] ?? slug(label);
    } else if (itemId === '15.1') {
      key = /w_([A-Z]+)/.exec(routesRaw ?? '')?.[1] ?? slug(label);
    } else {
      const lettered = /^([a-z]|\d{1,2})\.\s+(.*)$/.exec(label);
      if (lettered) {
        key = lettered[1]!;
        label = lettered[2]!;
      } else {
        key = slug(label.split(/—|\(/)[0]!);
      }
    }
    return {
      key,
      label,
      routesTo: routesRaw?.trim() || null,
      attentionCheckExpects: attention ? attention[1]! : null,
    };
  });
}

function parseConfirmation(raw: string) {
  // "Non-negotiables: Treat as firm boundaries / Review them first. Key facts: Still accurate / Change"
  return raw
    .split(/\.\s+/)
    .map((seg) => {
      const [label, opts] = seg.split(/:\s*/, 2) as [string, string];
      return { key: slug(label), label: label.trim(), options: buildOptions('15.2', splitList(opts), false) };
    });
}

export function parseItemBank(csvText: string): ItemDef[] {
  const records = parse(csvText, { columns: true, skip_empty_lines: true, bom: true }) as CsvRecord[];
  const byId = new Map<string, ItemDef>();
  const items: ItemDef[] = [];

  for (const r of records) {
    const id = r.v2_id.trim();
    const format = r.format.trim() as ItemFormat;
    const stage = r.stage.trim() as ItemStage;
    if (!FORMATS.includes(format)) throw new Error(`${id}: unknown format "${r.format}"`);
    if (!STAGES.includes(stage)) throw new Error(`${id}: unknown stage "${r.stage}"`);

    const [baseRaw, ...extrasRaw] = r.options.split(' + ').map((s) => s.trim());
    const extras = extrasRaw.flatMap(splitList);
    let labels: (string | null)[] = [];
    let anchors: [string, string] | null = null;
    let points: number | null = null;
    let rows: ItemRow[] | null = null;
    let parts: ItemDef['parts'] = null;
    let ordered = false;

    const same = /^Same \d+ options$/.exec(baseRaw ?? '');
    if (same) {
      const src = byId.get(SAME_AS[id] ?? '');
      if (!src) throw new Error(`${id}: unresolved "${baseRaw}"`);
      labels = src.options.filter((o) => o.special === null).map((o) => o.label);
      anchors = src.anchors ? [...src.anchors] : null;
    }

    switch (format) {
      case 'A':
        labels = [...AGREEMENT_LABELS];
        points = 5;
        ordered = true;
        break;
      case 'B':
      case 'D':
        labels = splitList(baseRaw ?? '');
        points = labels.length;
        ordered = true;
        break;
      case 'BP': {
        // Only end anchors are given; per-point labels are a content gap (D-004).
        anchors = anchorsFrom(baseRaw ?? '') ?? anchorsFrom(r.text.split(':').slice(1).join(':')) ?? anchors;
        if (!anchors) throw new Error(`${id}: BP item without anchors`);
        points = 5;
        labels = [anchors[0], null, null, null, anchors[1]];
        ordered = true;
        break;
      }
      case 'C':
      case 'F':
      case 'L':
        if (!same) labels = splitList(baseRaw ?? '');
        points = format === 'C' ? null : labels.length;
        ordered = format !== 'C' || ORDERED_OPERATOR.test(r.operator);
        break;
      case 'MX':
        rows = parseRows(id, r.matrix_rows);
        if (/^5-point$/.test(baseRaw ?? '')) {
          labels = [null, null, null, null, null]; // D3: scale labels not given (D-004)
        } else {
          labels = splitList(baseRaw ?? '');
        }
        points = labels.length;
        ordered = true;
        break;
      case 'MS':
        labels = splitList(baseRaw ?? '');
        break;
      case 'CONF':
        parts = parseConfirmation(r.options);
        break;
      case 'TXT':
        break;
    }

    const options = buildOptions(id, [...labels, ...extras], ordered);
    const def: ItemDef = {
      id,
      section: Number(r.section),
      sectionName: r.section_name.trim(),
      stage,
      text: r.text.trim(),
      format,
      points,
      anchors,
      options,
      rows,
      ordered,
      role: r.role.trim(),
      facet: r.facet.trim(),
      dimension: r.dimension.trim(),
      operator: r.operator.trim(),
      weightClass: r.weight_class.trim(),
      keying: r.keying.trim() === '+' ? '+' : r.keying.trim() === 'R' ? 'R' : null,
      comparesAgainst: r.compares_against.trim() || null,
      skippable: r.skippable.trim().toLowerCase() === 'yes',
      parts,
    };
    if (byId.has(id)) throw new Error(`duplicate item id ${id}`);
    byId.set(id, def);
    items.push(def);
  }
  return items;
}

function sqlString(s: string): string {
  return `'${s.replace(/'/g, "''")}'`;
}

export function seedSql(items: ItemDef[], version: string, sourceSha256: string): string {
  const lines = [
    `-- GENERATED by tools/codegen from packages/content/item-bank.v2.1.csv. Do not edit.`,
    `-- Source sha256 ${sourceSha256}`,
    `INSERT INTO questionnaire_versions (id, source_sha256, item_count)`,
    `VALUES (${sqlString(version)}, ${sqlString(sourceSha256)}, ${items.length})`,
    `ON CONFLICT (id) DO NOTHING;`,
    ``,
    `INSERT INTO items (questionnaire_version_id, item_id, sort_order, section, stage, format, definition)`,
    `VALUES`,
  ];
  const values = items.map(
    (it, i) =>
      `  (${sqlString(version)}, ${sqlString(it.id)}, ${i + 1}, ${it.section}, ${sqlString(it.stage)}, ${sqlString(it.format)}, ${sqlString(JSON.stringify(it))}::jsonb)`,
  );
  return `${lines.join('\n')}\n${values.join(',\n')}\nON CONFLICT (questionnaire_version_id, item_id) DO NOTHING;\n`;
}
