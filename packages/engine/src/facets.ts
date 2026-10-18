// Layer 2 instantiated for one direction (Math v4 "Facet map"): owner A evaluates partner B.
// Mirrors tools/reference-engine/erosiq_v4_oracle.py `Direction` record for record, in the same order.
import { catFit, clip, discA, isNum, mean, psi, type Params } from './operators';
import { fd } from './uncertainty';
import type { Measured } from './measurement';
import type { AnswerValue, CatMatrix, Component, Estimate, FacetRecord } from './types';

const SOLUTIONS_SUPPLY = 'help-find-practical-solutions';
const D3_ROWS = ['playful-banter-and-humour', 'debating-ideas-and-opinions', 'deep-personal-conversations', 'sharing-interests'];
const VALUE_ROWS = [
  'family', 'career-achievement', 'love-partnership', 'freedom-independence', 'financial-security',
  'personal-growth', 'faith-spirituality', 'adventure-experiences', 'service-community', 'stability',
];
const NEED_ROUTE: Record<string, string> = {
  calm: 'nonattack', reassure: 'reass_supply', space: 'pursue', direct: 'opencomm', account: 'repair', understood: 'responsive',
};
type Base = 'core' | 'sec' | 'low' | number;

export class Direction {
  readonly rows: FacetRecord[] = [];
  readonly aa: Measured['ans'];
  readonly ba: Measured['ans'];
  readonly ea: Measured['est'];
  readonly eb: Measured['est'];
  /** D-048: a branch not shown to either person makes its facet ineligible for the pair (not missing). */
  readonly hidden: Set<string>;

  constructor(
    readonly p: Params,
    readonly A: Measured,
    readonly B: Measured,
  ) {
    this.aa = A.ans;
    this.ba = B.ans;
    this.ea = A.est;
    this.eb = B.est;
    this.hidden = new Set([...A.hidden, ...B.hidden]);
  }

  add(dim: Component, facet: string, base: Base, s: number | null, c: number, se: number, rho: number | null, items: string[], modItem?: string, cat = 0, unsure = 0) {
    let w = typeof base === 'string' ? this.p.ag.baseWeights[base] : base;
    const mi = modItem ? this.aa[modItem] : undefined;
    if (isNum(mi)) w *= this.p.mod(mi);
    const ok = s !== null;
    this.rows.push({ dim, facet, w, c: ok ? c : 0, s, se: ok ? se : 0, rho: ok ? rho : null, items, cat, unsure });
  }

  private missing(dim: Component, facet: string, base: Base, modItem?: string) {
    this.add(dim, facet, base, null, 0, 0, null, [], modItem);
  }

  imp(item: string): number {
    const v = this.aa[item];
    return isNum(v) ? v : this.p.o.defaultImportance;
  }

  private est(side: 'a' | 'b', name: string): Estimate | null {
    return (side === 'a' ? this.ea : this.eb)[name] ?? null;
  }

  // --- operators --------------------------------------------------------------------------------
  fulNS(dim: Component, facet: string, base: Base, need: string, supply: string) {
    const a = this.est('a', need);
    const x = this.est('b', supply);
    if (!a || !x) return this.missing(dim, facet, base);
    const f = (av: number, xv: number) => psi(Math.max(0, av - xv), this.p.o.nsTau, this.p.o.deltaM);
    this.add(dim, facet, base, f(a.x, x.x), Math.min(a.c, x.c), fd(f, [a.x, x.x], [a.se, x.se]), Math.min(a.rho, x.rho), [...a.items, ...x.items]);
  }

  lev(dim: Component, facet: string, base: Base, name: string, modItem?: string) {
    const x = this.est('b', name);
    if (!x) return this.missing(dim, facet, base, modItem);
    this.add(dim, facet, base, x.x, x.c, x.se, x.rho, x.items, modItem);
  }

  fulT(dim: Component, facet: string, base: Base, targetItem: string, supply: string, opts: { imp?: number; ceiling?: boolean; modItem?: string } = {}) {
    const t = this.aa[targetItem];
    if (t === 'NSP') return; // A does not evaluate B on this facet: not eligible
    const x = this.est('b', supply);
    if (!isNum(t) || !x) return this.missing(dim, facet, base, opts.modItem);
    const tau = this.p.tau(opts.imp ?? this.p.o.defaultImportance);
    const f = opts.ceiling
      ? (xv: number) => psi(Math.max(0, xv - t), tau, this.p.o.delta)
      : (xv: number) => psi(Math.abs(xv - t), tau, this.p.o.delta);
    this.add(dim, facet, base, f(x.x), x.c, fd(f, [x.x], [x.se]), x.rho, [targetItem, ...x.items], opts.modItem);
  }

  simW(dim: Component, facet: string, base: Base, name: string, tau?: number, modItem?: string) {
    const a = this.est('a', name);
    const x = this.est('b', name);
    if (!a || !x) return this.missing(dim, facet, base, modItem);
    const t = tau ?? this.p.tau(this.p.o.defaultImportance);
    const f = (av: number, xv: number) => psi(Math.abs(av - xv), t, this.p.o.delta);
    this.add(dim, facet, base, f(a.x, x.x), Math.min(a.c, x.c), fd(f, [a.x, x.x], [a.se, x.se]), Math.min(a.rho, x.rho), [...a.items, ...x.items], modItem);
  }

  pat(dim: Component, facet: string, base: Base, pName: string, wName: string) {
    const ins = [this.est('a', pName), this.est('a', wName), this.est('b', pName), this.est('b', wName)];
    if (!ins.every(Boolean)) return this.missing(dim, facet, base);
    const es = ins as Estimate[];
    const e = this.p.o.patElevation;
    const g = (v: number) => Math.max(0, (v - e) / (1 - e));
    const f = (pa: number, wa: number, pb: number, wb: number) => clip(1 - (g(pa) * g(wb) + g(pb) * g(wa)));
    const xs = es.map((i) => i.x);
    this.add(dim, facet, base, f(xs[0]!, xs[1]!, xs[2]!, xs[3]!), Math.min(...es.map((i) => i.c)),
      fd((...v: number[]) => f(v[0]!, v[1]!, v[2]!, v[3]!), xs, es.map((i) => i.se)), Math.min(...es.map((i) => i.rho)), es.flatMap((i) => i.items));
  }

  cat(dim: Component, facet: string, base: Base, mx: CatMatrix, item: string) {
    const a = this.aa[item];
    const b = this.ba[item];
    const s = catFit(mx, a, b);
    const uns = Number(a === 'UNSURE') + Number(b === 'UNSURE');
    this.add(dim, facet, base, s, 1, 0, 1, [item], undefined, s !== null ? 2 : 0, s !== null ? uns : 0);
  }

  simO(dim: Component, facet: string, base: Base, item: string) {
    const a = this.aa[item];
    const b = this.ba[item];
    if ((a === 'WILD' || b === 'WILD') && a != null && b != null) return this.add(dim, facet, base, 1, 1, 0, 1, [item]);
    if (!isNum(a) || !isNum(b)) return this.missing(dim, facet, base);
    this.add(dim, facet, base, psi(Math.abs(a - b), this.p.o.simOTau, this.p.o.delta), 1, 0, 1, [item]);
  }

  /** SIM-P: centrality-weighted profile distance; profile SE from its row reliability (D-024). */
  simP(dim: Component, facet: string, base: Base, item: string, keys: readonly string[], tau: number, modItem?: string) {
    const pairs = keys.map((k) => [this.aa[`${item}.${k}`], this.ba[`${item}.${k}`]] as const);
    const both = pairs.filter(([a, b]) => isNum(a) && isNum(b)) as unknown as [number, number][];
    if (!both.length) return this.missing(dim, facet, base, modItem);
    const na = pairs.filter(([a]) => isNum(a)).length;
    const nb = pairs.filter(([, b]) => isNum(b)).length;
    const rb = this.p.m.profileRowRBar;
    const rho = (n: number) => (n * rb) / (1 + (n - 1) * rb);
    const seA = this.p.m.sigmaT * Math.sqrt(1 - rho(na));
    const seB = this.p.m.sigmaT * Math.sqrt(1 - rho(nb));
    const floor = this.p.o.simPOmegaFloor;
    const f = (da: number, db: number) => {
      let num = 0;
      let den = 0;
      for (const [a, b] of both) {
        const a2 = a + da;
        const b2 = b + db;
        const w = Math.max(a2, b2) + floor;
        num += w * Math.max(0, Math.abs(a2 - b2) - tau);
        den += w * (1 - tau);
      }
      return 1 - num / den;
    };
    this.add(dim, facet, base, f(0, 0), both.length / keys.length, fd(f, [0, 0], [seA, seB]), Math.min(rho(na), rho(nb)), [item], modItem);
  }

  // --- the facet map ------------------------------------------------------------------------------
  build(): this {
    const { aa, ba, p } = this;
    const o = p.o;
    const M = p.cfg.matrices;
    // INT
    this.fulNS('INT', 'depth', 'core', 'depth', 'depth');
    this.fulNS('INT', 'curiosity', 'core', 'curiosity', 'curiosity');
    const sw = aa['1.7'];
    if (typeof sw === 'string' && sw in o.switchTau) {
      this.simW('INT', 'disagree', 'sec', 'disagree', o.switchTau[sw]);
      this.simP('INT', 'conv_modes', 'low', 'D3', D3_ROWS, o.switchTau[sw]!);
    }
    const sa = aa['1.8'];
    const sb = ba['1.8'];
    if (Array.isArray(sa) && Array.isArray(sb)) {
      if (sa.length >= o.jacMinPicks && sb.length >= o.jacMinPicks) {
        const A = new Set<string>(sa);
        const B = new Set<string>(sb);
        const inter = [...A].filter((x) => B.has(x)).length;
        const union = new Set([...A, ...B]).size;
        this.add('INT', 'interests', 'low', Math.min(1, inter / union / o.jacSaturation), 1, 0, 1, ['1.8']);
      }
    } else {
      this.missing('INT', 'interests', 'low');
    }
    // PSY
    const sup = M.support;
    const needA = aa['2.1'];
    const supB = ba['2.2'];
    if (typeof needA === 'string' && typeof supB === 'string' && sup.rows.includes(needA) && sup.cols.includes(supB)) {
      this.add('PSY', 'support', 'core', sup.m[sup.rows.indexOf(needA)]![sup.cols.indexOf(supB)]!, 1, 0, 1, ['2.1', '2.2'], undefined, 2);
    } else {
      this.missing('PSY', 'support', 'core');
    }
    this.lev('PSY', 'openness', 'core', 'openness');
    this.lev('PSY', 'responsive', 'core', 'responsive');
    this.lev('PSY', 'opencomm', 'core', 'opencomm');
    this.fulT('PSY', 'closeness', 'core', '2.17', 'closeness');
    this.fulNS('PSY', 'reassurance', 'sec', 'reass_need', 'reass_supply');
    this.fulT('PSY', 'contact', 'sec', '3.6', 'contact');
    this.fulT('PSY', 'tone', 'sec', '3.8', 'tone');
    this.fulT('PSY', 'comm_mode', 'low', 'D7', 'commode');
    this.pat('PSY', 'attachment', 'low', 'reass_need', 'avoid');
    // AFF
    const w_ = this.est('a', 'aff_want');
    const e_ = this.est('b', 'aff_give');
    if (w_ && e_) {
      const f = (wv: number, ev: number) => discA(p, wv, ev, o.discTau);
      this.add('AFF', 'affection', 'core', f(w_.x, e_.x), Math.min(w_.c, e_.c), fd(f, [w_.x, e_.x], [w_.se, e_.se]), Math.min(w_.rho, e_.rho), [...w_.items, ...e_.items]);
    } else {
      this.missing('AFF', 'affection', 'core');
    }
    if (aa['4.10'] !== 'PNS' && ba['4.10'] !== 'PNS') {
      const fa = this.est('a', 'int_freq');
      const fb = this.est('b', 'int_freq');
      if (fa && fb) {
        const tau = p.tau(this.imp('4.11'));
        const f = (av: number, bv: number) => discA(p, av, bv, tau);
        this.add('AFF', 'int_freq', 'core', f(fa.x, fb.x), Math.min(fa.c, fb.c), fd(f, [fa.x, fb.x], [fa.se, fb.se]), Math.min(fa.rho, fb.rho), ['4.10'], '4.11');
      } else {
        this.missing('AFF', 'int_freq', 'core', '4.11');
      }
    }
    this.cat('AFF', 'exclusivity', 'core', M.exclusivity, '10.1');
    this.lev('AFF', 'int_comm', 'sec', 'int_comm', '4.14');
    this.simW('AFF', 'pacing', 'low', 'pacing');
    this.simW('AFF', 'friend_norms', 'low', 'friend_norms');
    // CON
    this.pat('CON', 'pursue_withdraw', 'core', 'pursue', 'withdraw');
    this.lev('CON', 'repair', 'core', 'repair');
    this.lev('CON', 'nonattack', 'core', 'nonattack');
    this.fulT('CON', 'timing', 'sec', '5.2', 'timing');
    for (const row of ['calm', 'reassure', 'space', 'direct', 'account', 'solution', 'understood']) {
      const i = aa[`5.12.${row}`];
      if (!isNum(i) || i <= 0) continue;
      const w = p.ag.conflictNeedWeight * i;
      const t = p.thr(i);
      if (row === 'solution') {
        const supB2 = ba['2.2'];
        if (supB2 == null) this.missing('CON', 'need_solution', w);
        else this.add('CON', 'need_solution', w, supB2 === SOLUTIONS_SUPPLY ? o.solutionNeedFit.match : o.solutionNeedFit.otherwise, 1, 0, 1, ['5.12', '2.2']);
        continue;
      }
      const x = this.est('b', NEED_ROUTE[row]!);
      if (!x) {
        this.missing('CON', `need_${row}`, w);
        continue;
      }
      const f = row === 'space'
        ? (pv: number) => psi(Math.max(0, t - (1 - pv)), 0, o.deltaM)
        : (xv: number) => psi(Math.max(0, t - xv), 0, o.deltaM);
      this.add('CON', `need_${row}`, w, f(x.x), x.c, fd(f, [x.x], [x.se]), x.rho, ['5.12', ...x.items]);
    }
    // VAL
    this.cat('VAL', 'children', 'core', M.children, '9.2');
    this.simP('VAL', 'values_profile', 'core', '6.1', VALUE_ROWS, p.tau(this.imp('6.2')), '6.2');
    this.lev('VAL', 'money_handling', 'core', 'money_handling');
    this.cat('VAL', 'living', 'sec', M.living, '9.10');
    if (!this.hidden.has('10.6')) this.cat('VAL', 'cohabiting', 'sec', M.cohabiting, '10.6');
    this.cat('VAL', 'career', 'sec', M.career, '6.6');
    const fits: number[] = [];
    for (const [mx, item] of [[M.roles, '6.7'], [M.household, '6.8']] as const) {
      const s = catFit(mx, aa[item], ba[item]);
      if (s !== null) fits.push(s);
    }
    this.add('VAL', 'roles', 'sec', fits.length ? mean(fits) : null, 1, 0, 1, ['6.7', '6.8'], undefined, 2 * fits.length, 0);
    this.simW('VAL', 'workfam', 'sec', 'workfam');
    this.simW('VAL', 'joint', 'sec', 'joint');
    this.simW('VAL', 'autonomy', 'sec', 'autonomy', p.tau(this.imp('9.9')), '9.9');
    this.fulT('VAL', 'social', 'sec', '7.2', 'social');
    this.fulT('VAL', 'structure', 'sec', '7.4', 'structure');
    this.fulT('VAL', 'fam_inv', 'sec', '9.5', 'fam_inv', { imp: this.imp('9.9'), ceiling: true, modItem: '9.9' });
    this.simO('VAL', 'timeline', 'sec', '10.3');
    this.simO('VAL', 'money_arrangement', 'sec', '8.8');
    this.fulT('VAL', 'money_style', 'low', '8.2', 'money_style');
    this.cat('VAL', 'pets', 'low', M.pets, '7.7');
    // SPI
    const ra = this.est('a', 'religiosity');
    const rb = this.est('b', 'religiosity');
    if (ra && rb) {
      const comfort = isNum(aa['11.9']) ? aa['11.9'] : 0.5;
      const tau = clip(p.tau(this.imp('11.8')) * (0.5 + comfort), o.religTauMin, o.religTauMax);
      const f = (av: number, bv: number) => psi(Math.abs(av - bv), tau, o.delta);
      this.add('SPI', 'religiosity', 'core', f(ra.x, rb.x), Math.min(ra.c, rb.c), fd(f, [ra.x, rb.x], [ra.se, rb.se]), Math.min(ra.rho, rb.rho), [...ra.items, ...rb.items], '11.8');
    } else {
      this.missing('SPI', 'religiosity', 'core', '11.8');
    }
    this.fulT('SPI', 'partner_practice', 'core', '11.5', 'practice');
    const imp118 = aa['11.8'];
    if (isNum(imp118) && imp118 >= o.beliefIdentityMinImportance) this.cat('SPI', 'belief_identity', 'sec', M.beliefIdentity, '11.6');
    const ua = aa['11.10'];
    const ub = ba['11.10'];
    if (this.hidden.has('11.10')) {
      // not shown to one of them: Upbringing is ineligible for this pair
    } else if (ua === 'within-my-tradition' && ub === 'within-my-tradition' && M.upbringing.withinWithinRequiresSameTradition) {
      const ta: AnswerValue | undefined = aa['11.7'];
      const tb: AnswerValue | undefined = ba['11.7'];
      const same = ta === tb && ta != null && !['other', 'none', 'PNS'].includes(ta as string);
      this.add('SPI', 'upbringing', 'sec', same ? 1 : 0, 1, 0, 1, ['11.10', '11.7'], undefined, 2);
    } else {
      this.cat('SPI', 'upbringing', 'sec', M.upbringing, '11.10');
    }
    return this;
  }
}
