import * as Sentry from '@sentry/nextjs';
import { scrub } from './lib/sentry-scrub';

// Server-side error reporting (architecture: Operations "Sentry … with PII scrubbing"). Off unless SENTRY_DSN is set.
export async function register() {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return;
  Sentry.init({ dsn, tracesSampleRate: 0, environment: process.env.VERCEL_ENV ?? 'local', beforeSend: (e) => scrub(e) });
}

export const onRequestError = Sentry.captureRequestError;
