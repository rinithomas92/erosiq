// Profile options and legal document versions. Content is data (architecture: "Code structure").

/** Branding wireframe 03 ("Profile setup"), Gender select. */
export const GENDER_OPTIONS = [
  { code: 'woman', label: 'Woman' },
  { code: 'man', label: 'Man' },
  { code: 'non-binary', label: 'Non-binary' },
  { code: 'self-describe', label: 'Self-describe' },
  { code: 'prefer-not-to-say', label: 'Prefer not to say' },
] as const;

/**
 * Branding wireframe 03, "What are you hoping for?". This is the profile's relationship intention
 * (PRD summary: profile fields). Boundary row g's intention matrix is NOT built on it yet
 * (docs/PROPOSALS.md §2, docs/decisions.md D-006).
 */
export const INTENTION_OPTIONS = [
  { code: 'long-term', label: 'Something long-term' },
  { code: 'exploring', label: 'Exploring something new' },
  { code: 'together-want-clarity', label: 'Already together — want clarity' },
  { code: 'not-sure', label: 'Not sure yet' },
] as const;

/**
 * PROPOSED (docs/decisions.md D-041): the wireframe leaves the orientation select empty and no doc lists
 * options. Private; used only to word results correctly. Needs product-owner review.
 */
export const ORIENTATION_OPTIONS = [
  { code: 'straight', label: 'Straight' },
  { code: 'gay', label: 'Gay' },
  { code: 'lesbian', label: 'Lesbian' },
  { code: 'bisexual', label: 'Bisexual' },
  { code: 'pansexual', label: 'Pansexual' },
  { code: 'asexual', label: 'Asexual' },
  { code: 'queer', label: 'Queer' },
  { code: 'questioning', label: 'Questioning' },
  { code: 'self-describe', label: 'Self-describe' },
  { code: 'prefer-not-to-say', label: 'Prefer not to say' },
] as const;

/** Stand-in avatar tiles (D-042): initials on a brand-palette colour until artwork exists. Keys stored in profiles.avatar_key. */
export const AVATAR_KEYS = ['avatar-01', 'avatar-02', 'avatar-03', 'avatar-04', 'avatar-05'] as const;
export type AvatarKey = (typeof AVATAR_KEYS)[number];

/**
 * Document versions recorded in `consents` (architecture: DPDP "versioned consent records").
 * TODO(technical architecture - mvp.md §Setup tasks before launch): lawyer review of the privacy notice
 * and terms before the closed beta; bump these versions when the reviewed text lands.
 */
export const LEGAL_VERSIONS = {
  terms: '2026-10-draft-1',
  privacy_notice: '2026-10-draft-1',
  /** The notice on the assessment intro (architecture: "A clear notice before the assessment"). */
  assessment_notice: '2026-10-draft-1',
} as const;
