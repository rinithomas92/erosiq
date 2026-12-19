import { DISPOSABLE_EMAIL_DOMAINS } from './data/disposable-email-domains';

let set: Set<string> | undefined;

/** True when the address uses a known throw-away domain (or a sub-domain of one). Bundled list, no network call. */
export function isDisposableEmail(email: string): boolean {
  const domain = email.trim().toLowerCase().split('@')[1];
  if (!domain) return false;
  set ??= new Set(DISPOSABLE_EMAIL_DOMAINS);
  const parts = domain.split('.');
  for (let i = 0; i < parts.length - 1; i++) if (set.has(parts.slice(i).join('.'))) return true;
  return false;
}
