import * as Sentry from '@sentry/nextjs';
import { scrub } from './lib/sentry-scrub';

// Browser error reporting. Off unless NEXT_PUBLIC_SENTRY_DSN is set; no replays, no tracing, scrubbed.
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
if (dsn) {
  Sentry.init({ dsn, tracesSampleRate: 0, beforeSend: (e) => scrub(e) });
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
