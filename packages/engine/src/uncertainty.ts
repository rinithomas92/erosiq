// Uncertainty (Math v4 "Uncertainty and confidence"): finite-difference propagation and the normal CDF.

/** SE over one SE of each estimated input, perturbed one at a time; zero-SE inputs contribute nothing. */
export function fd(f: (...xs: number[]) => number, xs: readonly number[], ses: readonly number[]): number {
  let tot = 0;
  for (let k = 0; k < xs.length; k++) {
    const se = ses[k]!;
    if (!se) continue;
    const up = [...xs];
    const dn = [...xs];
    up[k]! += se;
    dn[k]! -= se;
    const d = (f(...up) - f(...dn)) / 2;
    tot += d * d;
  }
  return Math.sqrt(tot);
}

/** erfc: Maclaurin series for erf below 3, modified-Lentz continued fraction above. Same algorithm as
 *  the oracle; matches math.erfc to ~1e-16 (D-039). JavaScript has no built-in erf. */
export function erfc(x: number): number {
  if (x < 0) return 2 - erfc(-x);
  if (x < 3) {
    let term = x;
    let total = x;
    let n = 0;
    while (Math.abs(term) > 1e-17 * Math.abs(total)) {
      n += 1;
      term *= (2 * x * x) / (2 * n + 1);
      total += term;
    }
    return 1 - (2 / Math.sqrt(Math.PI)) * Math.exp(-x * x) * total;
  }
  const tiny = 1e-300;
  let f = x;
  let c = x;
  let d = 0;
  for (let k = 1; k < 200; k++) {
    const a = k / 2;
    d = x + a * d;
    d = d === 0 ? tiny : d;
    c = x + a / c;
    c = c === 0 ? tiny : c;
    d = 1 / d;
    const delta = c * d;
    f *= delta;
    if (Math.abs(delta - 1) < 1e-16) break;
  }
  return Math.exp(-x * x) / (Math.sqrt(Math.PI) * f);
}

export const phi = (z: number) => 0.5 * erfc(-z / Math.sqrt(2));
