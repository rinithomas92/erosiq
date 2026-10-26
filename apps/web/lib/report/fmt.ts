// The one place numbers are turned into text for the couple report, on screen and in the PDF. Integers only;
// ranges round outward; never a percent sign; never NaN, undefined, null or "-0".

function finite(n: number, what: string): number {
  if (typeof n !== 'number' || !Number.isFinite(n)) throw new Error(`report number: ${what} is not a finite number`);
  return n;
}

/** Nearest integer with no negative zero. */
export function int(n: number): number {
  const r = Math.round(finite(n, 'value'));
  return r === 0 ? 0 : r;
}

export const fmtScore = (n: number) => String(int(n));

/** "68 out of 100". */
export const outOf = (n: number) => `${int(n)} out of 100`;

/** "60–76" (en dash), or just "40" when a cap pins both ends. The inputs are already rounded outward by the engine. */
export function fmtRange(lo: number, hi: number): string {
  const a = int(lo);
  const b = int(hi);
  if (a > b) throw new Error('report number: range is upside down');
  return a === b ? String(a) : `${a}–${b}`;
}

/** Rounds a raw range outward (floor the low end, ceiling the high end) and clips to 1 to 99. */
export function outward(lo: number, hi: number): [number, number] {
  return [Math.max(1, Math.floor(finite(lo, 'lo'))), Math.min(99, Math.ceil(finite(hi, 'hi')))];
}

/** Signed index points with one decimal and a true minus sign: "+1.2", "−12.8", "0.0". */
export function fmtPoints(p: number, digits = 1): string {
  const x = finite(p, 'points');
  const r = Number(Math.abs(x).toFixed(digits));
  if (r === 0) return (0).toFixed(digits);
  return `${x < 0 ? '−' : '+'}${r.toFixed(digits)}`;
}

/** A whole-number gap in index points, unsigned: "22". */
export const fmtGap = (n: number) => String(Math.abs(int(n)));

/** A guard so a chart is never given NaN or Infinity. */
export function num(n: number, what = 'value'): number {
  return finite(n, what);
}

/** Rupees from paise for prices on the payment screens: "₹299" or "₹149.50". Never a stray decimal. */
export function fmtRupees(paise: number): string {
  const p = int(paise);
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: p % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 }).format(p / 100);
}
