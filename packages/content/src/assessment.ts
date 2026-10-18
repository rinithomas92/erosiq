// Assessment structure: the 8 parts of the progress rail (Branding wireframes 08–16) mapped onto the
// item bank's 16 sections (docs/decisions.md D-014). Copy here is human-written UI text.

export type PartSlug = 'intellectual' | 'psychological' | 'intimacy' | 'values' | 'conflict' | 'spiritual' | 'needs' | 'priorities';

export interface Part {
  slug: PartSlug;
  /** Rail label (wireframe 09). */
  title: string;
  /** Item bank sections in this part, in question order. */
  sections: readonly number[];
  /** Section intro line. */
  blurb: string;
  /** Next-up line on "Section complete" (wireframe 13). */
  nextUp: string;
}

/** Rail order wins over CSV order (D-014): Values before Conflict. */
export const PARTS: readonly Part[] = [
  {
    slug: 'intellectual',
    title: 'Intellectual Chemistry',
    sections: [1],
    blurb: 'How you think, talk and stay curious — and what kind of conversation keeps you interested in someone.',
    nextUp: 'how you think, talk and stay curious.',
  },
  {
    slug: 'psychological',
    title: 'Psychological Alignment',
    sections: [2, 3],
    blurb: 'How you handle feelings, reassurance and vulnerability, and how you like to communicate.',
    nextUp: 'how you handle feelings, reassurance and vulnerability.',
  },
  {
    slug: 'intimacy',
    title: 'Intimacy & Affection',
    sections: [4],
    blurb: 'Affection, closeness, personal space and intimacy expectations.',
    nextUp: 'affection, closeness and intimacy expectations.',
  },
  {
    slug: 'values',
    title: 'Values & Lifestyle',
    sections: [6, 7, 8, 9, 10],
    blurb: 'What matters to you day to day and in the long run: values, routines, money, family and commitment.',
    nextUp: 'values, routines, money, family and commitment.',
  },
  {
    slug: 'conflict',
    title: 'Conflict Style',
    sections: [5],
    blurb: 'What happens when you disagree, and what helps the two of you get back on track.',
    nextUp: 'what happens when you disagree, and how you repair.',
  },
  {
    slug: 'spiritual',
    title: 'Spiritual Alignment',
    sections: [11],
    blurb: 'What religion, spirituality or meaning is to you, and how much it shapes your life.',
    nextUp: 'what religion, spirituality or meaning is to you.',
  },
  {
    slug: 'needs',
    title: 'Needs & boundaries',
    sections: [12, 13, 14, 16],
    blurb: 'Habits, the qualities you look for, and what you won’t accept.',
    nextUp: 'the qualities you look for and what you won’t accept.',
  },
  {
    slug: 'priorities',
    title: 'Priorities',
    sections: [15],
    blurb: 'How much each area should count in your results.',
    nextUp: 'how much each area should count in your results.',
  },
];

/** The six dimension parts ("Section n of 6"). */
export const DIMENSION_PARTS = PARTS.slice(0, 6);

/** The sensitive-section notice comes before this part (PRD; Branding page 12). */
export const SENSITIVE_PART: PartSlug = 'intimacy';

/**
 * Items shown on the merged "Needs & non-negotiables" page (wireframe 14, D-005) and the Priorities page
 * (wireframe 15) instead of one per screen.
 */
export const NEEDS_PAGE_ITEMS = ['14.1', '12.7', '13.1', '16.1'] as const;
export const PRIORITIES_PAGE_ITEMS = ['15.1', '15.2'] as const;

/** Session-only items: asked per connection (Milestone 5), never in the reusable assessment. */
export const SESSION_ONLY_ITEMS = ['10.4', '10.5'] as const;

/**
 * Facts the 15.2 "Key facts" review lists: the answers that act as constraint evidence for 12.7 rows
 * (Math v4 §4.2), so the person confirms them before results depend on them.
 */
export const KEY_FACT_ITEMS = ['9.1', '9.2', '9.3', '10.1', '11.7', '12.1', '12.2', '12.3'] as const;

/**
 * Items left out of the questionnaire until their wording is approved: D3 has no scale labels or end
 * anchors (docs/decisions.md D-004, proposal in docs/PROPOSALS.md §3). It is an optional Depth item, so
 * leaving it out only lowers Intellectual coverage slightly; nothing is invented.
 */
export const PENDING_ITEMS = ['D3'] as const;

/** Asked once per connection, privately (D-014; D-012): section 17 plus the relocation and distance branches. */
export const SESSION_ITEMS = ['17.1', '17.2', '17.3', '10.4', '10.5', '17.4', '17.5', '17.6', '17.7'] as const;
/** 10.4 and 10.5 are shown when 17.3 ("Do you currently live in the same city?") is No or Not sure yet (item bank: "activated by 17.3"). */
export const DISTANCE_ITEMS = ['10.4', '10.5'] as const;
export const DISTANCE_TRIGGER = { item: '17.3', in: ['no', 'not-sure-yet'] } as const;
