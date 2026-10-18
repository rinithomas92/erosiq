// PII scrubbing shared by the browser and server Sentry setups (architecture: Controls "Logs": no answers,
// custom text or report content in logs or Sentry). Only the error type, message and stack leave.
type Ev = { request?: { data?: unknown; cookies?: unknown; headers?: Record<string, string>; query_string?: unknown }; user?: unknown; extra?: unknown; breadcrumbs?: unknown };

export function scrub<T>(event: T): T {
  const e = event as unknown as Ev;
  if (e.request) {
    delete e.request.data;
    delete e.request.cookies;
    delete e.request.query_string;
    if (e.request.headers) e.request.headers = { 'user-agent': e.request.headers['user-agent'] ?? '' };
  }
  delete e.user;
  delete e.extra;
  delete e.breadcrumbs;
  return event;
}
