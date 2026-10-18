// Product analytics event names (technical architecture - mvp.md, `events`: "event name, session state,
// timestamp; never answer content"). The database check allows ^[a-z][a-z0-9_.]{1,63}$ only.

export const EVENTS = {
  assessmentStarted: 'assessment.started',
  assessmentSubmitted: 'assessment.submitted',
  resultReady: 'result.ready',
  /** D-050 beta metric: the pair band was capped by a hard conflict while the owning dimension's band stayed
   *  higher, so the report shows PAIR-CAP-01. Rate = result.cap_note / result.ready. Carries no dimension. */
  resultCapNote: 'result.cap_note',
} as const;
export type EventName = (typeof EVENTS)[keyof typeof EVENTS];

/** Beta metrics read from `events` by the funnel-metrics job and shown on /admin. */
export const BETA_METRICS = [
  {
    id: 'pair-cap-01-rate',
    label: 'Results showing PAIR-CAP-01',
    numerator: EVENTS.resultCapNote,
    denominator: EVENTS.resultReady,
    /** Simulated reference: 36 of 209 golden pairs at 4.0.1, 36 of 212 at 4.1.0 (synthetic, not real pairs). */
    simulatedRate: 36 / 212,
  },
] as const;
