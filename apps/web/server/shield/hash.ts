import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

// Keyed, non-reversible hashes for ErosShield: phone and email (duplicate and re-registration checks), IP and device
// (sign-up velocity), OTP codes. HMAC-SHA256 with a server-side key, so a database dump alone cannot be matched
// against a list of known phone numbers. Raw values are never stored or logged.

function hashKey(): string {
  const k = process.env.SHIELD_HASH_KEY ?? (process.env.NODE_ENV === 'production' ? '' : process.env.BETTER_AUTH_SECRET ?? 'erosiq-dev-shield-key');
  if (!k) throw new Error('SHIELD_HASH_KEY is not set (see apps/web/.env.example)');
  return k;
}

export const keyedHash = (purpose: 'phone' | 'email' | 'ip' | 'device' | 'otp', value: string): string =>
  createHmac('sha256', hashKey()).update(`${purpose}:${value}`).digest('hex');

/** Lower-case, trimmed; a Gmail-style "+tag" is left alone (people use it legitimately), dots are not collapsed. */
export const normaliseEmail = (e: string) => e.trim().toLowerCase();

export const emailHash = (e: string) => keyedHash('email', normaliseEmail(e));
export const phoneHash = (e164: string) => keyedHash('phone', e164.trim());

export function randomCode(length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) out += String(randomInt(0, 10));
  return out;
}

/** The code is bound to its challenge id, so a hash from one challenge can't be replayed on another. */
export const codeHash = (challengeId: string, code: string) => keyedHash('otp', `${challengeId}:${code}`);

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Hamming distance between two 16-hex-char (64-bit) signatures. */
export function signatureDistance(a: string, b: string): number {
  let d = 0;
  for (let i = 0; i < 16; i++) {
    let x = parseInt(a[i]!, 16) ^ parseInt(b[i]!, 16);
    while (x) {
      d += x & 1;
      x >>= 1;
    }
  }
  return d;
}

export const maskPhone = (p: string) => (p.length > 4 ? `${p.slice(0, 3)}${'•'.repeat(Math.max(0, p.length - 5))}${p.slice(-2)}` : '••••');
export const maskEmail = (e: string) => {
  const [l = '', d = ''] = e.split('@');
  return `${l.slice(0, 1)}${'•'.repeat(Math.max(1, l.length - 1))}@${d}`;
};
