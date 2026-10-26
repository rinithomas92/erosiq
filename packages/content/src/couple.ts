// Couple report v2 (docs/plans/couple-report-v2.md): version stamps written onto every couple and private
// report row, so a session keeps the template, copy and illustrations it was generated with.
export const COUPLE_TEMPLATE_VERSION = 'couple-2.0.0';
/** Bumped when copy library v2 changes (Phase 2 replaces the placeholder). */
export const COUPLE_COPY_VERSION = 'couple-copy-0.1.0';
export const COUPLE_ILLUSTRATION_VERSION = 'illus-0.1.0';

/**
 * Safety items 5.13 and 13.1 are never scored. The fixed, reviewed safety text (copy key NOTICE.SAFETY) is
 * shown, in the person's own Just-for-you tab only, to someone whose answers name any of these.
 * TODO(owner review): confirm this trigger and write the reviewed copy before launch.
 */
export const SAFETY_TRIGGERS = {
  '5.13': ['very-important', 'non-negotiable'],
  '13.1': ['repeated-verbal-humiliation', 'threats-or-intimidation', 'physical-violence'],
} as const;
