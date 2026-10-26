// Chart scenes for the couple report. Pure functions of payload values: no data of their own, no hooks, no DOM.
// Each handles a score that is band-only (numeric: false, drawn faded, never a made-up value), a capped pair,
// and "not enough answers" (null). Colour never carries meaning alone: every mark has a word, a letter or a
// different shape beside it. Text is 14px or larger in scene units; scenes are at most 360 units wide.
import type { PublicScore } from '@/server/loaders/couple-report';
import { t } from '@erosiq/content';
import { fmtGap, fmtPoints, int } from '@/lib/report/fmt';
import { arc, circle, g, line, path, poly, rect, text, wedge, wrap, type Node, type Scene, polar } from '../draw/scene';

const seg = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('en', { granularity: 'grapheme' }) : null;
const graphemes = (s: string): string[] => (seg ? [...seg.segment(s)].map((x) => x.segment) : [...s]);
/** First letter of a name, upper case; safe for Devanagari and other scripts. */
export const initial = (name: string) => (graphemes(name.trim())[0] ?? '?').toLocaleUpperCase();
/** A name shortened by letters (not bytes) to fit a label. */
export function shortName(name: string, max = 12): string {
  const gs = graphemes(name.trim());
  return gs.length <= max ? gs.join('') : gs.slice(0, max - 1).join('') + '…';
}

type Score = PublicScore | null;
const live = (s: Score): s is PublicScore & { numeric: true } => Boolean(s && s.numeric && Number.isFinite(s.score));
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

function avatar(cx: number, cy: number, r: number, name: string, which: 'a' | 'b'): Node {
  return g([
    circle(cx, cy, r, which === 'a' ? { fill: 'mark' } : { fill: 'blush', stroke: 'mark', sw: 2 }),
    text(cx, cy + r * 0.34, initial(name), r * 0.9, which === 'a' ? 'onMark' : 'text', { weight: 700, anchor: 'middle' }),
  ]);
}

// ---------------------------------------------------------------- ScoreGauge
export function gaugeScene(s: Score, bandWord: string | null): Scene {
  const w = 300;
  const h = 188;
  const cx = 150;
  const cy = 146;
  const r = 108;
  const A0 = -90; // value 0 at nine o'clock, 100 at three o'clock (clockwise from twelve)
  const ang = (v: number) => A0 + (v / 100) * 180;
  const nodes: Node[] = [];
  const numeric = live(s);
  nodes.push(path(arc(cx, cy, r, ang(0), ang(100)), { stroke: 'tint', sw: 18, opacity: numeric ? 1 : 0.6, dash: numeric ? undefined : [3, 7] }));
  if (numeric) {
    nodes.push(path(arc(cx, cy, r, ang(Math.max(0, s.lo)), ang(Math.min(100, s.hi))), { stroke: 'rose', sw: 18 }));
    const [mx, my] = polar(cx, cy, r, ang(s.score));
    nodes.push(circle(mx, my, 13, { fill: 'mark', stroke: 'surface', sw: 4 }));
  }
  const [t0x, t0y] = polar(cx, cy, r - 16, ang(50));
  const [t1x, t1y] = polar(cx, cy, r + 16, ang(50));
  nodes.push(line(t0x, t0y, t1x, t1y, { stroke: 'muted', sw: 2 }));
  nodes.push(text(cx, 16, t('GAUGE.TICK'), 14, 'muted', { anchor: 'middle', weight: 600 }));
  if (numeric) {
    nodes.push(text(cx, cy - 6, String(int(s.score)), 58, 'text', { anchor: 'middle', weight: 700 }));
    nodes.push(text(cx, cy + 22, 'out of 100', 14, 'muted', { anchor: 'middle', weight: 600 }));
  } else {
    nodes.push(text(cx, cy - 34, wrap(bandWord ?? t('SIGNAL.NONE.LABEL'), 18, 2), 18, 'text', { anchor: 'middle', weight: 700, lh: 1.2 }));
    nodes.push(text(cx, cy - 2, wrap(t('GATE.NUMBER'), 30, 3), 14, 'muted', { anchor: 'middle' }));
  }
  return { w, h, nodes };
}

// ---------------------------------------------------------------- BridgeArrows
export function bridgeScene(a: string, b: string, ab: Score, ba: Score): Scene {
  const w = 300;
  const h = 152;
  const nodes: Node[] = [avatar(40, 62, 26, a, 'a'), avatar(260, 62, 26, b, 'b')];
  nodes.push(text(40, 112, shortName(a, 10), 14, 'text', { anchor: 'middle', weight: 600 }), text(260, 112, shortName(b, 10), 14, 'text', { anchor: 'middle', weight: 600 }));
  const arrow = (y: number, dir: 1 | -1, sc: Score) => {
    const x0 = dir === 1 ? 76 : 224;
    const x1 = dir === 1 ? 224 : 76;
    const on = live(sc);
    const out: Node[] = [line(x0, y, x1 - dir * 10, y, { stroke: on ? 'mark' : 'ctl', sw: 3, dash: on ? undefined : [4, 5] })];
    out.push(poly([[x1, y], [x1 - dir * 14, y - 8], [x1 - dir * 14, y + 8]], { fill: on ? 'mark' : 'ctl' }));
    out.push(text(150, y - 8, on ? String(int(sc.score)) : t('BAND.ONLY'), on ? 20 : 14, on ? 'text' : 'muted', { anchor: 'middle', weight: 700 }));
    return out;
  };
  nodes.push(...arrow(36, 1, ab), ...arrow(82, -1, ba));
  return { w, h, nodes };
}

// ---------------------------------------------------------------- AreaFlower
export interface FlowerPetal {
  short: string;
  ab: Score;
  ba: Score;
}
export function flowerScene(petals: FlowerPetal[], a: string, b: string): Scene {
  const w = 360;
  const h = 340;
  const cx = 180;
  const cy = 170;
  const r0 = 22;
  const rOf = (v: number) => r0 + (84 * v) / 100;
  const nodes: Node[] = [];
  nodes.push(circle(cx, cy, rOf(50), { stroke: 'line', sw: 1.5, dash: [3, 5] }));
  const step = 360 / petals.length;
  petals.forEach((p, i) => {
    const th = i * step;
    const half = (side: 'ab' | 'ba') => {
      const sc = p[side];
      const a0 = side === 'ab' ? th - step * 0.42 : th + step * 0.02;
      const a1 = side === 'ab' ? th - step * 0.02 : th + step * 0.42;
      if (live(sc)) {
        const out: Node[] = [path(wedge(cx, cy, r0, rOf(sc.score), a0, a1), { fill: side === 'ab' ? 'mark' : 'rose' })];
        const [lx, ly] = polar(cx, cy, Math.max(r0 + 12, rOf(sc.score) - 12), (a0 + a1) / 2);
        out.push(text(lx, ly + 5, initial(side === 'ab' ? a : b), 14, side === 'ab' ? 'onMark' : 'text', { anchor: 'middle', weight: 700 }));
        return out;
      }
      return [path(wedge(cx, cy, r0, rOf(48), a0, a1), { stroke: 'ctl', sw: 1.5, dash: [3, 4], opacity: 0.8 })];
    };
    nodes.push(...half('ab'), ...half('ba'));
    const [lx, ly] = polar(cx, cy, 128, th);
    const anchor = Math.abs(lx - cx) < 12 ? 'middle' : lx > cx ? 'start' : 'end';
    nodes.push(text(lx + (anchor === 'start' ? 2 : anchor === 'end' ? -2 : 0), ly + 5, p.short, 14, 'text', { anchor, weight: 600 }));
  });
  return { w, h, nodes };
}

// ---------------------------------------------------------------- SplitBar
export function splitBarScene(a: string, b: string, ab: Score, ba: Score, together: Score): Scene {
  const w = 300;
  const h = 116;
  const x0 = 20;
  const x1 = 280;
  const X = (v: number) => x0 + ((x1 - x0) * clamp(v, 0, 100)) / 100;
  const nodes: Node[] = [rect(x0, 46, x1 - x0, 10, { rx: 5, fill: 'tint' })];
  nodes.push(line(X(50), 38, X(50), 64, { stroke: 'muted', sw: 2 }), text(X(50), 112, '50', 14, 'muted', { anchor: 'middle', weight: 600 }));
  if (live(together)) {
    nodes.push(rect(X(together.lo), 46, Math.max(2, X(together.hi) - X(together.lo)), 10, { rx: 5, fill: 'blush' }));
    nodes.push(line(X(together.score), 40, X(together.score), 62, { stroke: 'rose', sw: 5 }));
  }
  if (live(ab)) {
    const x = X(ab.score);
    nodes.push(line(x, 24, x, 46, { stroke: 'mark', sw: 2 }), circle(x, 16, 14, { fill: 'mark' }), text(x, 21, initial(a), 14, 'onMark', { anchor: 'middle', weight: 700 }));
  }
  if (live(ba)) {
    const x = X(ba.score);
    nodes.push(line(x, 56, x, 72, { stroke: 'mark', sw: 2 }), poly([[x, 60], [x + 14, 74], [x, 88], [x - 14, 74]], { fill: 'blush', stroke: 'mark', sw: 2 }), text(x, 79, initial(b), 14, 'text', { anchor: 'middle', weight: 700 }));
  }
  return { w, h, nodes };
}

// ---------------------------------------------------------------- FitDots
export const FIT_COUNT: Record<string, number> = { ALIGNED: 4, IN_SYNC: 4, CLOSE: 3, DIFFERENT: 2, FAR: 1 };
export function fitDotsScene(state: string): Scene {
  const n = FIT_COUNT[state] ?? 0;
  return { w: 60, h: 16, nodes: [0, 1, 2, 3].map((i) => circle(8 + i * 15, 8, 5.5, i < n ? { fill: 'mark' } : { stroke: 'ctl', sw: 1.5 })) };
}

// ---------------------------------------------------------------- Seesaw
export function seesawScene(a: string, b: string, gapPoints: number): Scene {
  const w = 300;
  const h = 170;
  const gap = Number.isFinite(gapPoints) ? gapPoints : 0;
  const phi = -clamp(gap * 0.35, -14, 14); // the better-met side sits lower
  const L = 100;
  const rad = (phi * Math.PI) / 180;
  const px = 150;
  const py = 118;
  const lx = px - L * Math.cos(rad);
  const ly = py - L * Math.sin(rad);
  const rx = px + L * Math.cos(rad);
  const ry = py + L * Math.sin(rad);
  return {
    w,
    h,
    nodes: [
      poly([[px, py + 4], [px - 24, 158], [px + 24, 158]], { fill: 'tint', stroke: 'ctl', sw: 2 }),
      g([rect(-L, -4, 2 * L, 8, { rx: 4, fill: 'mark' })], { x: px, y: py, rotate: [phi, 0, 0] }),
      avatar(lx, ly - 30, 22, a, 'a'),
      avatar(rx, ry - 30, 22, b, 'b'),
    ],
  };
}

// ---------------------------------------------------------------- SignalBars
export function signalBarsScene(grade: 'High' | 'Medium' | 'Low' | null): Scene {
  const n = grade === 'High' ? 3 : grade === 'Medium' ? 2 : grade === 'Low' ? 1 : 0;
  return { w: 36, h: 28, nodes: [0, 1, 2].map((i) => rect(2 + i * 12, 26 - (10 + i * 8), 8, 10 + i * 8, i < n ? { rx: 2, fill: 'mark' } : { rx: 2, stroke: 'ctl', sw: 1.5 })) };
}

// ---------------------------------------------------------------- BuildingBlocks
export interface Block {
  label: string;
  /** An index score 1 to 99, or null when only a band is shown. */
  value: number | null;
}
/** Together: each area against 50, the typical pair. No weights, so nothing can be solved for a priority. */
export function blocksVs50(items: Block[]): Scene {
  const rowH = 34;
  const w = 320;
  const h = 30 + rowH * items.length;
  const base = 214;
  const px = 2;
  const nodes: Node[] = [text(base, 14, '50', 14, 'muted', { anchor: 'middle', weight: 600 }), line(base, 22, base, h - 4, { stroke: 'muted', sw: 2 })];
  items.forEach((it, i) => {
    const y = 30 + i * rowH;
    nodes.push(text(4, y + 19, it.label, 14, 'text', { weight: 600 }));
    if (it.value === null || !Number.isFinite(it.value)) {
      nodes.push(rect(base - 14, y + 4, 28, 20, { rx: 4, stroke: 'ctl', sw: 1.5, dash: [3, 4] }), text(base + 22, y + 19, t('BAND.ONLY').split(' ')[0]!, 14, 'muted'));
      return;
    }
    const d = (it.value - 50) * px;
    const bx = d >= 0 ? base : base + d;
    nodes.push(rect(bx, y + 4, Math.max(3, Math.abs(d)), 20, { rx: 4, fill: d >= 0 ? 'mark' : 'rose' }));
    nodes.push(text(d >= 0 ? base + d + 6 : base + d - 6, y + 19, String(int(it.value)), 14, 'text', { anchor: d >= 0 ? 'start' : 'end', weight: 700 }));
  });
  return { w, h, nodes };
}

/** Private: a person's own waterfall, from a typical partner to their score, with the exact points. */
export function blocksWaterfall(base: number, steps: { label: string; points: number }[], total: number): Scene {
  const rowH = 34;
  const w = 320;
  const h = 30 + rowH * (steps.length + 2);
  const cum = [base];
  steps.forEach((s) => cum.push(cum[cum.length - 1]! + s.points));
  const all = [base, total, ...cum];
  const lo = Math.min(...all) - 4;
  const hi = Math.max(...all) + 4;
  const X = (v: number) => 120 + (170 * (v - lo)) / (hi - lo);
  const nodes: Node[] = [];
  const row = (i: number, label: string, v0: number, v1: number, tone: 'fixed' | 'up' | 'down', value: string) => {
    const y = 14 + i * rowH;
    nodes.push(text(4, y + 19, label, 14, 'text', { weight: 600 }));
    const x0 = X(Math.min(v0, v1));
    nodes.push(rect(x0, y + 4, Math.max(3, Math.abs(X(v1) - X(v0))), 20, { rx: 4, fill: tone === 'fixed' ? 'muted' : tone === 'up' ? 'mark' : 'rose' }));
    nodes.push(text(Math.max(X(v0), X(v1)) + 6, y + 19, value, 14, 'text', { weight: 700 }));
  };
  row(0, 'Typical', lo, base, 'fixed', String(int(base)));
  steps.forEach((s, i) => row(i + 1, s.label, cum[i]!, cum[i + 1]!, s.points >= 0 ? 'up' : 'down', fmtPoints(s.points)));
  row(steps.length + 1, 'Your score', lo, total, 'fixed', String(int(total)));
  return { w, h, nodes };
}

// ---------------------------------------------------------------- PriorityMap2x2
export interface MapItem {
  code: string;
  quadrant: 'HIGH_HIGH' | 'HIGH_LOW' | 'LOW_HIGH' | 'LOW_LOW';
}
export function priorityMapScene(items: MapItem[]): Scene {
  const w = 300;
  const gx = 84;
  const gy = 8;
  const cw = 106;
  const ch = 100;
  const pos = { LOW_HIGH: [0, 0], HIGH_HIGH: [1, 0], LOW_LOW: [0, 1], HIGH_LOW: [1, 1] } as const;
  const nodes: Node[] = [];
  (Object.keys(pos) as (keyof typeof pos)[]).forEach((q) => {
    const [cxn, cyn] = pos[q];
    nodes.push(rect(gx + cxn * (cw + 4), gy + cyn * (ch + 4), cw, ch, { rx: 10, fill: q === 'HIGH_HIGH' ? 'blush' : 'tint', stroke: 'line', sw: 1.5 }));
    const inQ = items.filter((i) => i.quadrant === q);
    inQ.forEach((it, k) => {
      const col = k % 3;
      const row = Math.floor(k / 3);
      const x = gx + cxn * (cw + 4) + 22 + col * 31;
      const y = gy + cyn * (ch + 4) + 26 + row * 34;
      nodes.push(circle(x, y, 14, { fill: 'mark' }), text(x, y + 5, it.code, 14, 'onMark', { anchor: 'middle', weight: 700 }));
    });
  });
  nodes.push(text(gx + cw / 2, 232, t('AXIS.LESS'), 14, 'muted', { anchor: 'middle', weight: 600 }));
  nodes.push(text(gx + cw + 4 + cw / 2, 232, t('AXIS.MORE'), 14, 'muted', { anchor: 'middle', weight: 600 }));
  nodes.push(text(gx - 8, 54, t('AXIS.BETTER').split(' '), 14, 'muted', { anchor: 'end', weight: 600 }));
  nodes.push(text(gx - 8, 158, t('AXIS.LESSMET').split(' '), 14, 'muted', { anchor: 'end', weight: 600 }));
  return { w, h: 244, nodes };
}

// ---------------------------------------------------------------- PatternLoop
export function patternLoopScene(steps: [string, string, string, string]): Scene {
  const w = 300;
  const h = 232;
  const bw = 134;
  const bh = 86;
  const P = [[4, 4], [162, 4], [162, 130], [4, 130]] as const;
  const nodes: Node[] = [];
  P.forEach(([x, y], i) => {
    nodes.push(rect(x, y, bw, bh, { rx: 12, fill: 'tint', stroke: 'line', sw: 1.5 }));
    nodes.push(circle(x + 14, y + 14, 11, { fill: 'mark' }), text(x + 14, y + 19, String(i + 1), 14, 'onMark', { anchor: 'middle', weight: 700 }));
    nodes.push(text(x + 10, y + 42, wrap(steps[i]!, 17, 3), 14, 'text', { lh: 1.2 }));
  });
  const head = (x: number, y: number, dx: number, dy: number): Node => poly([[x, y], [x - dx * 12 - dy * 7, y - dy * 12 + dx * 7], [x - dx * 12 + dy * 7, y - dy * 12 - dx * 7]], { fill: 'mark' });
  nodes.push(line(4 + bw + 2, 47, 158, 47, { stroke: 'mark', sw: 2.5 }), head(160, 47, 1, 0));
  nodes.push(line(229, 4 + bh + 2, 229, 126, { stroke: 'mark', sw: 2.5 }), head(229, 128, 0, 1));
  nodes.push(line(160, 173, 4 + bw + 2, 173, { stroke: 'mark', sw: 2.5 }), head(4 + bw, 173, -1, 0));
  nodes.push(line(71, 128, 71, 4 + bh + 2, { stroke: 'mark', sw: 2.5 }), head(71, 4 + bh, 0, -1));
  return { w, h, nodes };
}

// ---------------------------------------------------------------- ScoreRing
export function scoreRingScene(s: Score, bandWord: string | null): Scene {
  const w = 120;
  const h = 120;
  const nodes: Node[] = [circle(60, 60, 48, { stroke: 'tint', sw: 12, dash: live(s) ? undefined : [3, 7] })];
  if (live(s)) {
    const sweep = clamp((s.score / 100) * 360, 4, 359);
    nodes.push(path(arc(60, 60, 48, 0, sweep), { stroke: 'mark', sw: 12 }));
    nodes.push(text(60, 70, String(int(s.score)), 32, 'text', { anchor: 'middle', weight: 700 }));
  } else {
    nodes.push(text(60, 56, wrap(bandWord ?? 'Band only', 12, 3), 14, 'text', { anchor: 'middle', weight: 600, lh: 1.15 }));
  }
  return { w, h, nodes };
}

export { fmtGap };
