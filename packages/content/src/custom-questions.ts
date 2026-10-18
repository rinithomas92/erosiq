// Custom questions a person writes for the people they invite (Math v4 "Custom and session-specific
// questions"; technical architecture - mvp.md: custom_questions). Structured formats are scored; free text
// never is. Caps: 5 personal per person, 3 per session (also enforced by a database trigger).

export const CUSTOM_LIMITS = { personal: 5, session: 3, textMax: 200, optionMax: 60, optionsMin: 2, optionsMax: 5, scaleLabelMax: 40 } as const;

export const CUSTOM_FORMATS = [
  { code: 'yes_no', label: 'Yes or no' },
  { code: 'single_choice', label: 'Pick one of a few options' },
  { code: 'scale', label: 'A scale from 1 to 5' },
  { code: 'free_text', label: 'In their own words (not scored)' },
] as const;
export type CustomFormat = (typeof CUSTOM_FORMATS)[number]['code'];

/** Importance levels, worded as in 14.1; values are i on [0, 1]. */
export const CUSTOM_IMPORTANCE = [
  { code: 'nice-to-have', label: 'Nice to have', value: 0.25 },
  { code: 'important', label: 'Important', value: 0.5 },
  { code: 'very-important', label: 'Very important', value: 0.75 },
  { code: 'essential', label: 'Essential', value: 1 },
] as const;

/** How the author rates each option of a single-choice question. */
export const CHOICE_FIT = [
  { code: 'ideal', label: 'Ideal' },
  { code: 'acceptable', label: 'Acceptable' },
  { code: 'not', label: 'Not for me' },
] as const;

export const SCALE_DIRECTIONS = [
  { code: 'at_least', label: 'At least' },
  { code: 'about', label: 'About' },
  { code: 'at_most', label: 'At most' },
] as const;

/** Shown wherever questions are written or answered (architecture: "Aggregate only … B is told this before answering"). */
export const CUSTOM_DISCLOSURE =
  'People you invite answer these when they join. They never see the answer you hope for, and you never see their individual answers, only how many of your questions were met.';
