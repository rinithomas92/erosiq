// The illustration library: original, parametric scenes, drawn from simple shapes with the brand palette.
//   areaScene(area, state)  seven motifs times five states, thirty-five scenes from one function
//   explainerScene(1..4)    the four "How to read this" cards
//   coverScene(a, b)        two figures joined by a soft arc
//   emptyScene()            a plain, quiet shape waiting to be filled
// Rules: abstract figures with no gender cues (same-gender pairs are common), no photos, no hearts or rings, no
// imagery that implies a forecast. Each scene stays small (a few dozen primitives). Alt text comes from the
// copy library as ILLUS.{area}.{state}.ALT.
import { circle, g, line, path, poly, rect, text, type Node, type Scene } from '../draw/scene';
import { initial } from './charts';

export type SceneArea = 'INT' | 'PSY' | 'AFF' | 'CON' | 'VAL' | 'SPI' | 'PN';
export type SceneState = 'IN_SYNC' | 'CLOSE' | 'DIFFERENT' | 'FAR' | 'NOT_ENOUGH';

/** A figure: a head and a rounded body. `which` changes fill and outline so the two are never told apart by colour alone. */
function figure(x: number, baseY: number, which: 'a' | 'b', faint = false): Node {
  const body = which === 'a' ? { fill: 'mark' as const } : { fill: 'blush' as const, stroke: 'mark' as const, sw: 2 };
  const o = faint ? { opacity: 0.4 } : {};
  return g([
    rect(x - 12, baseY - 34, 24, 34, { rx: 12, ...body, ...o, ...(faint ? { dash: [3, 4] as [number, number], stroke: 'ctl' as const, sw: 1.5, fill: 'none' as const } : {}) }),
    circle(x, baseY - 46, 10, { ...body, ...o, ...(faint ? { dash: [3, 4] as [number, number], stroke: 'ctl' as const, sw: 1.5, fill: 'none' as const } : {}) }),
  ]);
}

function motif(area: SceneArea, cx: number, cy: number, op: number): Node {
  const s = { stroke: 'mark' as const, sw: 2.5, opacity: op };
  const f = { fill: 'rose' as const, opacity: op };
  switch (area) {
    case 'INT':
      return g([
        rect(cx - 62, cy - 20, 54, 30, { rx: 10, ...f }),
        poly([[cx - 30, cy + 10], [cx - 22, cy + 10], [cx - 32, cy + 20]], f),
        rect(cx + 8, cy - 8, 54, 30, { rx: 10, fill: 'blush', opacity: op }),
        poly([[cx + 30, cy + 22], [cx + 38, cy + 22], [cx + 34, cy + 32]], { fill: 'blush', opacity: op }),
        line(cx - 54, cy - 5, cx - 18, cy - 5, { stroke: 'mark', sw: 2.5, opacity: op }),
        line(cx + 16, cy + 7, cx + 52, cy + 7, { stroke: 'mark', sw: 2.5, opacity: op }),
      ]);
    case 'PSY':
      return g([12, 24, 36].map((r) => path(`M${cx - r} ${cy + 16}A${r} ${r} 0 0 1 ${cx + r} ${cy + 16}`, s)));
    case 'AFF':
      return g([
        path(`M${cx - 4} ${cy + 20}C${cx - 40} ${cy + 12} ${cx - 40} ${cy - 18} ${cx - 8} ${cy - 18}C${cx - 8} ${cy - 2} ${cx - 8} ${cy + 8} ${cx - 4} ${cy + 20}Z`, f),
        path(`M${cx + 4} ${cy + 20}C${cx + 40} ${cy + 12} ${cx + 40} ${cy - 18} ${cx + 8} ${cy - 18}C${cx + 8} ${cy - 2} ${cx + 8} ${cy + 8} ${cx + 4} ${cy + 20}Z`, { fill: 'blush', stroke: 'mark', sw: 2, opacity: op }),
      ]);
    case 'CON':
      return g([
        path(`M${cx - 60} ${cy + 12}C${cx - 30} ${cy + 12} ${cx - 20} ${cy - 14} ${cx} ${cy - 14}C${cx + 20} ${cy - 14} ${cx + 30} ${cy + 12} ${cx + 60} ${cy + 12}`, s),
        path(`M${cx - 60} ${cy - 14}C${cx - 30} ${cy - 14} ${cx - 20} ${cy + 12} ${cx} ${cy + 12}C${cx + 20} ${cy + 12} ${cx + 30} ${cy - 14} ${cx + 60} ${cy - 14}`, { stroke: 'rose', sw: 2.5, opacity: op }),
      ]);
    case 'VAL':
      return g([
        poly([[cx - 40, cy + 20], [cx - 40, cy - 2], [cx - 18, cy - 20], [cx + 4, cy - 2], [cx + 4, cy + 20]], { fill: 'blush', stroke: 'mark', sw: 2.5, opacity: op }),
        rect(cx - 24, cy + 4, 12, 16, { fill: 'rose', opacity: op }),
        line(cx + 30, cy + 20, cx + 30, cy - 18, s),
        poly([[cx + 30, cy - 18], [cx + 56, cy - 10], [cx + 30, cy - 2]], f),
      ]);
    case 'SPI':
      return g([
        circle(cx, cy, 13, f),
        ...[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
          const r = (a * Math.PI) / 180;
          return line(cx + Math.cos(r) * 20, cy + Math.sin(r) * 20, cx + Math.cos(r) * 30, cy + Math.sin(r) * 30, s);
        }),
      ]);
    case 'PN':
      return g(
        [0, 1, 2].flatMap((i) => [rect(cx - 44, cy - 20 + i * 18, 12, 12, { rx: 3, ...f }), line(cx - 24, cy - 14 + i * 18, cx + 36, cy - 14 + i * 18, s)]),
      );
  }
}

export function areaScene(area: SceneArea, state: SceneState): Scene {
  const w = 300;
  const h = 170;
  const base = 128;
  const faint = state === 'NOT_ENOUGH';
  const op = state === 'IN_SYNC' || state === 'CLOSE' ? 1 : state === 'DIFFERENT' ? 0.8 : state === 'FAR' ? 0.55 : 0.3;
  const nodes: Node[] = [motif(area, 150, 36, op)];
  const rose = { stroke: 'rose' as const, sw: 5 };
  switch (state) {
    case 'IN_SYNC':
      nodes.push(path('M20 146C90 138 210 138 280 146', rose), figure(134, base, 'a'), figure(168, base, 'b'));
      break;
    case 'CLOSE':
      nodes.push(path('M20 140C100 140 190 146 282 146', rose), path('M20 152C100 152 200 150 282 146', { stroke: 'blush', sw: 5 }), figure(112, base, 'a'), figure(188, base, 'b'));
      break;
    case 'DIFFERENT':
      nodes.push(
        path('M20 134C80 134 100 124 140 120', rose),
        path('M20 156C90 156 120 160 160 160', { stroke: 'blush', sw: 5 }),
        path('M160 160C210 160 230 146 282 144', { stroke: 'ctl', sw: 3, dash: [5, 6] }),
        path('M140 120C190 116 230 136 282 144', { stroke: 'ctl', sw: 3, dash: [5, 6] }),
        figure(80, 124, 'a'),
        figure(220, base + 14, 'b'),
      );
      break;
    case 'FAR':
      nodes.push(path('M16 140L112 140', rose), path('M188 148L284 148', { stroke: 'blush', sw: 5 }), line(120, 144, 180, 144, { stroke: 'ctl', sw: 3, dash: [2, 8] }), figure(52, 134, 'a'), figure(248, 142, 'b'));
      break;
    case 'NOT_ENOUGH':
      nodes.push(path('M20 146L280 146', { stroke: 'ctl', sw: 3, dash: [3, 7] }), figure(112, base, 'a', true), figure(188, base, 'b', true), text(150, 112, '?', 30, 'muted', { anchor: 'middle', weight: 700 }));
      break;
  }
  void faint;
  return { w, h, nodes };
}

/** The four "How to read this" cards: a scale with a typical tick, a range, signal bars, and a snapshot frame. */
export function explainerScene(n: 1 | 2 | 3 | 4): Scene {
  const w = 220;
  const h = 110;
  switch (n) {
    case 1:
      return {
        w,
        h,
        nodes: [rect(20, 52, 180, 10, { rx: 5, fill: 'tint' }), line(110, 38, 110, 76, { stroke: 'mark', sw: 3 }), text(110, 98, '50', 20, 'text', { anchor: 'middle', weight: 700 }), text(20, 30, '0', 14, 'muted', { weight: 600 }), text(200, 30, '100', 14, 'muted', { anchor: 'end', weight: 600 })],
      };
    case 2:
      return { w, h, nodes: [rect(20, 52, 180, 10, { rx: 5, fill: 'tint' }), rect(70, 52, 70, 10, { rx: 5, fill: 'rose' }), circle(110, 57, 12, { fill: 'mark', stroke: 'surface', sw: 3 }), line(70, 74, 70, 90, { stroke: 'muted', sw: 2 }), line(140, 74, 140, 90, { stroke: 'muted', sw: 2 })] };
    case 3:
      return { w, h, nodes: [0, 1, 2].map((i) => rect(64 + i * 36, 86 - (22 + i * 20), 26, 22 + i * 20, i < 2 ? { rx: 4, fill: 'mark' } : { rx: 4, stroke: 'ctl', sw: 2, dash: [3, 4] })) };
    case 4:
      return {
        w,
        h,
        nodes: [rect(54, 18, 112, 78, { rx: 10, stroke: 'mark', sw: 3 }), line(54, 40, 166, 40, { stroke: 'mark', sw: 3 }), circle(110, 69, 14, { fill: 'rose' }), line(76, 12, 76, 24, { stroke: 'mark', sw: 3 }), line(144, 12, 144, 24, { stroke: 'mark', sw: 3 })],
      };
  }
}

export function coverScene(a: string, b: string): Scene {
  const w = 320;
  const h = 150;
  return {
    w,
    h,
    nodes: [
      path('M70 118C110 30 210 30 250 118', { stroke: 'rose', sw: 5 }),
      circle(70, 78, 40, { fill: 'mark' }),
      text(70, 92, initial(a), 38, 'onMark', { anchor: 'middle', weight: 700 }),
      circle(250, 78, 40, { fill: 'blush', stroke: 'mark', sw: 3 }),
      text(250, 92, initial(b), 38, 'text', { anchor: 'middle', weight: 700 }),
    ],
  };
}

export function emptyScene(): Scene {
  return { w: 220, h: 120, nodes: [rect(40, 26, 140, 70, { rx: 16, stroke: 'ctl', sw: 2, dash: [4, 6] }), circle(110, 61, 12, { stroke: 'ctl', sw: 2, dash: [3, 5] })] };
}
