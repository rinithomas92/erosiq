// Sign-in identifiers and password rules, shared by the sign-up/sign-in forms and the server.

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

/** Basic password rules: 8–128 characters with at least one letter and one number. Returns problems, or []. */
export function passwordProblems(pw: string): string[] {
  const out: string[] = [];
  if (pw.length < PASSWORD_MIN) out.push(`At least ${PASSWORD_MIN} characters`);
  if (pw.length > PASSWORD_MAX) out.push(`No more than ${PASSWORD_MAX} characters`);
  if (!/[A-Za-z]/.test(pw)) out.push('At least one letter');
  if (!/\d/.test(pw)) out.push('At least one number');
  return out;
}

export const PASSWORD_RULES = [`At least ${PASSWORD_MIN} characters`, 'At least one letter', 'At least one number'] as const;

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

/**
 * Normalises a phone number to E.164. Ten digits without a country code are taken as Indian (+91), the
 * launch market. Returns null for anything that isn't 8–15 digits.
 */
export function normalizePhone(input: string): string | null {
  const raw = input.trim();
  const digits = raw.replace(/[^\d]/g, '');
  if (raw.startsWith('+')) return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return null;
}

/**
 * Better Auth's user row needs an email, so a phone-only account gets a placeholder on a reserved domain
 * (`.invalid`, RFC 2606). Nothing is ever sent to it.
 */
export const PHONE_EMAIL_DOMAIN = 'phone.erosiq.invalid';
export const placeholderEmailForPhone = (e164: string) => `${e164.replace('+', 'p')}@${PHONE_EMAIL_DOMAIN}`;
export const isPlaceholderEmail = (email: string | null | undefined) => Boolean(email?.toLowerCase().endsWith(`@${PHONE_EMAIL_DOMAIN}`));
