// Pure identity rules (no I/O), unit-tested in identity.unit.test.ts.
import { randomInt } from 'node:crypto';

/** Crockford base-32 without I, L, O, U (matches the profiles.eros_id CHECK). */
export const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
/** New IDs skip 0 and 1 as well (they read like O and I/L), so an ID is easy to copy by eye. Older IDs stay valid. */
const ID_CHARS = CROCKFORD.replace(/[01]/g, '');
export const EROS_ID_PATTERN = /^ER-[0-9A-HJKMNP-TV-Z]{5}$/;

/** ErosIQ ID: "ER-" + 5 random base-32 characters (architecture: "ErosIQ ID"). */
export function generateErosId(rand: (max: number) => number = randomInt): string {
  let s = 'ER-';
  for (let i = 0; i < 5; i++) s += ID_CHARS[rand(ID_CHARS.length)];
  return s;
}

/** Today's calendar date in India (launch market; D-043), as YYYY-MM-DD. */
export function todayInIndia(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** Whole years between a YYYY-MM-DD birth date and a YYYY-MM-DD day. A 29 Feb birthday counts on 1 Mar. */
export function ageOn(dob: string, day: string): number {
  const [by, bm, bd] = dob.split('-').map(Number) as [number, number, number];
  const [ty, tm, td] = day.split('-').map(Number) as [number, number, number];
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) age -= 1;
  return age;
}

export const MIN_AGE = 18;

/** True when the person is 18 or over today in India. */
export function isAdult(dob: string, now: Date = new Date()): boolean {
  return ageOn(dob, todayInIndia(now)) >= MIN_AGE;
}

/** A real calendar date as YYYY-MM-DD, or null. */
export function toIsoDate(day: number, month: number, year: number): string | null {
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
