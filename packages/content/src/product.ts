// Locked product decisions (technical architecture - mvp.md, "Product decisions").
// Each is a config value so it can change later without redesign.

/** OD-16: ₹299 per pair, one-time. Free during the closed beta. Stored in paise. */
export const REPORT_PRICE_PAISE = 29_900;
export const REPORT_CURRENCY = 'INR' as const;
/** Closed beta has no payments (architecture: Build plan step 8). */
export const PAYMENTS_ENABLED_DEFAULT = false;

/** OD-17: invite links expire after 14 days; the inviter can send a fresh link. */
export const INVITE_EXPIRY_DAYS = 14;

/** Math v4 §3 / Custom questions: caps on user-authored questions. */
export const MAX_PERSONAL_CUSTOM_QUESTIONS = 5;
export const MAX_SESSION_QUESTIONS = 3;

export const MIN_AGE_YEARS = 18;

/** OD-23: descriptive, comparative labels. Never "match" or success language. */
export const PAIR_BANDS = ['Some alignment', 'Moderate alignment', 'Strong alignment'] as const;
export type PairBand = (typeof PAIR_BANDS)[number];
export const BALANCE_BANDS = ['Balanced', 'Somewhat uneven', 'Notably uneven'] as const;
export type BalanceBand = (typeof BALANCE_BANDS)[number];
export const NOT_ENOUGH_ANSWERS = 'Not enough answers' as const;
export const CONFIDENCE_GRADES = ['Low', 'Medium', 'High'] as const;
export type ConfidenceGrade = (typeof CONFIDENCE_GRADES)[number];

/** A two-band range is shown when no single band reaches the display probability (Math v4 §5.4). */
export function bandRangeLabel(lower: PairBand, upper: PairBand): string {
  const short = (b: PairBand) => b.replace(' alignment', '');
  return `${short(lower)} to ${short(upper)} alignment`;
}

/**
 * The six dimensions, in the one order used on every screen (Branding: UX principle 6;
 * Landing and Map wireframes). Descriptions are the wireframes' "What it measures" lines.
 */
export const DIMENSIONS = [
  { key: 'INT', name: 'Intellectual Chemistry', measures: 'Conversation depth, curiosity, stimulation and openness to ideas.' },
  { key: 'PSY', name: 'Psychological Alignment', measures: 'Emotional availability, reassurance, vulnerability and communication needs.' },
  { key: 'AFF', name: 'Intimacy & Affection', measures: 'Affection, closeness, personal space and intimacy expectations.' },
  { key: 'VAL', name: 'Values & Lifestyle', measures: 'Family, career, children, money attitudes, lifestyle and future plans.' },
  { key: 'CON', name: 'Conflict Style', measures: 'Directness, cooling-off needs, compromise, apology, repair and closure.' },
  { key: 'SPI', name: 'Spiritual Alignment', measures: 'Importance, practice, meaning, partner participation and openness to difference.' },
] as const;
export type DimensionKey = (typeof DIMENSIONS)[number]['key'];

/** Version stamps carried by every result (architecture: Configuration and versions). */
export const QUESTIONNAIRE_VERSION_ID = '2.1';
export const SCORING_VERSION_ID = '4.0.1';
