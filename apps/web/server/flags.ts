import 'server-only';

/**
 * COUPLE_REPORT_V2 (docs/plans/couple-report-v2.md): one couple report plus a private tab per person, a
 * downloadable PDF and the Split / I'll cover it bill. Off until the quality gate passes; then the flag and the
 * old personal-report code are removed.
 */
export const coupleReportV2 = () => process.env.COUPLE_REPORT_V2 === '1';
