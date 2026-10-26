// The shared drawing layer (owner answer for Phase 3): each visual is defined once as a small scene of
// primitives. Phase 2 renders a scene as screen SVG (dom.tsx); Phase 3 renders the same scene with react-pdf's
// Svg. Only features react-pdf supports are used: rect, circle, line, path, polygon, text, group translate and
// rotate. Colours are token names, never CSS variables, so each target can resolve them.
import type { Token } from './tokens';

export interface Paint {
  fill?: Token | 'none';
  stroke?: Token;
  sw?: number;
  opacity?: number;
  dash?: [number, number];
}

export type Node =
  | ({ k: 'rect'; x: number; y: number; w: number; h: number; rx?: number } & Paint)
  | ({ k: 'circle'; cx: number; cy: number; r: number } & Paint)
  | ({ k: 'line'; x1: number; y1: number; x2: number; y2: number } & Paint)
  | ({ k: 'path'; d: string } & Paint)
  | ({ k: 'poly'; points: [number, number][] } & Paint)
  | { k: 'text'; x: number; y: number; lines: string[]; size: number; weight?: 400 | 600 | 700; anchor?: 'start' | 'middle' | 'end'; fill: Token; lh?: number; opacity?: number }
  | { k: 'g'; x?: number; y?: number; rotate?: [number, number, number]; children: Node[] };

export interface Scene {
  w: number;
  h: number;
  nodes: Node[];
}

export const rect = (x: number, y: number, w: number, h: number, p: Paint & { rx?: number } = {}): Node => ({ k: 'rect', x, y, w, h, ...p });
export const circle = (cx: number, cy: number, r: number, p: Paint = {}): Node => ({ k: 'circle', cx, cy, r, ...p });
export const line = (x1: number, y1: number, x2: number, y2: number, p: Paint = {}): Node => ({ k: 'line', x1, y1, x2, y2, ...p });
export const path = (d: string, p: Paint = {}): Node => ({ k: 'path', d, ...p });
export const poly = (points: [number, number][], p: Paint = {}): Node => ({ k: 'poly', points, ...p });
export const text = (
  x: number,
  y: number,
  s: string | string[],
  size: number,
  fill: Token,
  o: { weight?: 400 | 600 | 700; anchor?: 'start' | 'middle' | 'end'; lh?: number; opacity?: number } = {},
): Node => ({ k: 'text', x, y, lines: Array.isArray(s) ? s : [s], size, fill, ...o });
export const g = (children: Node[], o: { x?: number; y?: number; rotate?: [number, number, number] } = {}): Node => ({ k: 'g', children, ...o });

/** Greedy word wrap by character count (a fixed-width estimate that is good enough for 14px UI text). */
export function wrap(s: string, maxChars: number, maxLines = 4): string[] {
  const out: string[] = [];
  let cur = '';
  for (const w of s.split(/\s+/)) {
    if (cur && (cur + ' ' + w).length > maxChars) {
      out.push(cur);
      cur = w;
    } else cur = cur ? cur + ' ' + w : w;
  }
  if (cur) out.push(cur);
  if (out.length > maxLines) {
    const kept = out.slice(0, maxLines);
    kept[maxLines - 1] = kept[maxLines - 1]!.replace(/\s*\S*$/, '') + '…';
    return kept;
  }
  return out;
}

/** Point on a circle, angle in degrees measured clockwise from twelve o'clock. */
export const polar = (cx: number, cy: number, r: number, deg: number): [number, number] => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
};

export const f = (n: number) => String(Math.round(n * 100) / 100);

/** A ring wedge path from angle a0 to a1 (degrees clockwise from twelve), inner radius r0 to outer r1. */
export function wedge(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number): string {
  const [x0, y0] = polar(cx, cy, r1, a0);
  const [x1, y1] = polar(cx, cy, r1, a1);
  const [x2, y2] = polar(cx, cy, r0, a1);
  const [x3, y3] = polar(cx, cy, r0, a0);
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  return `M${f(x0)} ${f(y0)}A${f(r1)} ${f(r1)} 0 ${large} 1 ${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}A${f(r0)} ${f(r0)} 0 ${large} 0 ${f(x3)} ${f(y3)}Z`;
}

/** An arc (stroke only) between two angles at radius r. */
export function arc(cx: number, cy: number, r: number, a0: number, a1: number): string {
  const [x0, y0] = polar(cx, cy, r, a0);
  const [x1, y1] = polar(cx, cy, r, a1);
  return `M${f(x0)} ${f(y0)}A${f(r)} ${f(r)} 0 ${Math.abs(a1 - a0) > 180 ? 1 : 0} 1 ${f(x1)} ${f(y1)}`;
}
