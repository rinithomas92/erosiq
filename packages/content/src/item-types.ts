// Types for item definitions generated from item-bank.v2.1.csv by tools/codegen.
// Source of truth: ../important documents/ErosIQ_Questionnaire_v2.1_item_bank.csv

/** Response formats, from Mathematical Architecture v4 "Response normalisation". */
export type ItemFormat = 'A' | 'B' | 'C' | 'BP' | 'F' | 'L' | 'MX' | 'MS' | 'D' | 'CONF' | 'TXT';

export type ItemStage = 'Core' | 'Branched' | 'Depth' | 'Session';

/**
 * Special response codes (Math v4 "Special response codes"). They carry meaning and are never
 * ordinary missing data: NSP = no strong preference (facet leaves A's active set), WILD = a flexible
 * couple-arrangement stance (fits any answer), UNSURE = negotiable column / half coverage,
 * PNS = prefer not to say (missing; Discuss as constraint evidence).
 */
export type SpecialCode = 'NSP' | 'WILD' | 'UNSURE' | 'PNS';

export interface ItemOption {
  /** Stable code stored in `responses.value`. */
  code: string;
  /**
   * Display label. `null` where the item bank gives only end anchors (BP and D3 scales);
   * see docs/decisions.md D-004. The UI must not invent wording.
   */
  label: string | null;
  /** 0-based position among the item's base (non-special) options; null for special codes. */
  ordinal: number | null;
  /** Mapping onto [0, 1] for ordered formats (evenly spaced, Math v4 [A]); null otherwise. */
  value: number | null;
  special: SpecialCode | null;
  /** Selecting this option clears all others (multi-select "None of these", "Prefer not to answer"). */
  exclusive: boolean;
}

export interface ItemRow {
  key: string;
  label: string;
  /** Routing note from the item bank, e.g. "partner's Non-attacking conduct". Never shown to users. */
  routesTo: string | null;
  /** Embedded attention check: the option label the respondent is asked to choose. */
  attentionCheckExpects: string | null;
}

export interface ItemDef {
  id: string;
  section: number;
  sectionName: string;
  stage: ItemStage;
  text: string;
  format: ItemFormat;
  /** Number of scale points for scale formats (A, B, BP, F, L, MX, D). */
  points: number | null;
  /** End anchors for bipolar scales that have no per-point labels. */
  anchors: readonly [string, string] | null;
  options: readonly ItemOption[];
  rows: readonly ItemRow[] | null;
  /** True for formats where answers are option codes in an ordered scale. */
  ordered: boolean;
  role: string;
  facet: string;
  dimension: string;
  operator: string;
  weightClass: string;
  keying: '+' | 'R' | null;
  comparesAgainst: string | null;
  skippable: boolean;
  /** For multi-part confirmation items (15.2): the sub-questions. */
  parts: readonly { key: string; label: string; options: readonly ItemOption[] }[] | null;
}
