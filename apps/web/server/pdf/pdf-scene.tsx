import 'server-only';
import type { ReactNode } from 'react';
import { Circle, G, Line, Path, Polygon, Rect, Svg, Text as SvgText, Tspan } from '@react-pdf/renderer';
import type { Node, Scene } from '@/components/report/draw/scene';
import { LIGHT_HEX, type Token } from '@/components/report/draw/tokens';

// The PDF renderer for the shared drawing layer: the same scenes the screen draws, here as react-pdf Svg with
// explicit light-theme colours. Only supported SVG features are used (rect, circle, line, path, polygon, text,
// translate and rotate). Text is drawn one line at a time, in Noto Sans Devanagari when a line has Devanagari.

const hex = (t: Token | 'none' | undefined) => (t === undefined ? undefined : t === 'none' ? 'none' : LIGHT_HEX[t]);
const DEVANAGARI = /([ऀ-ॿ‌‍]+)/;
/** A line with Devanagari and no Latin letters or digits is drawn whole in the Devanagari font (its spaces fall back harmlessly). */
const allDevanagari = (l: string) => DEVANAGARI.test(l) && !/[A-Za-z0-9]/.test(l);

// react-pdf's Tspan accepts a style at runtime but its types omit it.
const DEVA_TSPAN = { style: { fontFamily: 'Noto Sans Devanagari' } };

function paint(n: { fill?: Token | 'none'; stroke?: Token; sw?: number; opacity?: number; dash?: [number, number] }) {
  return {
    fill: hex(n.fill) ?? 'none',
    stroke: hex(n.stroke),
    strokeWidth: n.stroke ? (n.sw ?? 1) : undefined,
    opacity: n.opacity,
    strokeDasharray: n.dash ? n.dash.join(' ') : undefined,
    strokeLinecap: n.stroke ? ('round' as const) : undefined,
    strokeLinejoin: n.stroke ? ('round' as const) : undefined,
  };
}

function node(n: Node, key: number): ReactNode {
  switch (n.k) {
    case 'rect':
      return <Rect key={key} x={n.x} y={n.y} width={n.w} height={n.h} rx={n.rx} ry={n.rx} {...paint(n)} />;
    case 'circle':
      return <Circle key={key} cx={n.cx} cy={n.cy} r={n.r} {...paint(n)} />;
    case 'line':
      return <Line key={key} x1={n.x1} y1={n.y1} x2={n.x2} y2={n.y2} {...paint({ ...n, fill: 'none' })} />;
    case 'path':
      return <Path key={key} d={n.d} {...paint(n)} />;
    case 'poly':
      return <Polygon key={key} points={n.points.map((p) => p.join(',')).join(' ')} {...paint(n)} />;
    case 'text':
      return (
        <G key={key}>
          {n.lines.map((l, i) => (
            <SvgText
              key={i}
              x={n.x}
              y={n.y + i * (n.lh ?? 1.25) * n.size}
              fill={hex(n.fill)}
              fillOpacity={n.opacity}
              textAnchor={n.anchor ?? 'start'}
              style={{ fontFamily: allDevanagari(l) ? 'Noto Sans Devanagari' : 'Plus Jakarta Sans', fontSize: n.size, fontWeight: n.weight ?? 400 }}
            >
              {allDevanagari(l) || !DEVANAGARI.test(l) ? l : l.split(DEVANAGARI).filter((x) => x !== '').map((run, j) => (DEVANAGARI.test(run) ? <Tspan key={j} {...(DEVA_TSPAN as object)}>{run}</Tspan> : run))}
            </SvgText>
          ))}
        </G>
      );
    case 'g': {
      const tr = `${n.x || n.y ? `translate(${n.x ?? 0} ${n.y ?? 0})` : ''}${n.rotate ? ` rotate(${n.rotate.join(' ')})` : ''}`.trim();
      return (
        <G key={key} transform={tr || undefined}>
          {n.children.map(node)}
        </G>
      );
    }
  }
}

/** A scene at a given width in points; the height follows the scene's own proportions. */
export function PdfScene({ scene, width }: { scene: Scene; width: number }) {
  return (
    <Svg viewBox={`0 0 ${scene.w} ${scene.h}`} width={width} height={(width * scene.h) / scene.w}>
      {scene.nodes.map(node)}
    </Svg>
  );
}
