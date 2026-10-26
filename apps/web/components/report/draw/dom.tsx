import type { ReactNode } from 'react';
import type { Node, Scene } from './scene';
import { CSS_VAR, type Token } from './tokens';

// Screen renderer for a scene: plain inline SVG, rendered on the server, themed through CSS variables.
// Every drawing is role="img" with an aria-label from the copy library and a visually hidden text equivalent.

const c = (t: Token | 'none' | undefined) => (t === undefined ? undefined : t === 'none' ? 'none' : `var(${CSS_VAR[t]})`);

function paint(n: { fill?: Token | 'none'; stroke?: Token; sw?: number; opacity?: number; dash?: [number, number] }) {
  return {
    fill: c(n.fill) ?? 'none',
    stroke: c(n.stroke),
    strokeWidth: n.stroke ? (n.sw ?? 1) : undefined,
    opacity: n.opacity,
    strokeDasharray: n.dash ? n.dash.join(' ') : undefined,
    strokeLinecap: n.stroke ? ('round' as const) : undefined,
    strokeLinejoin: n.stroke ? ('round' as const) : undefined,
  };
}

function renderNode(n: Node, key: number): ReactNode {
  switch (n.k) {
    case 'rect':
      return <rect key={key} x={n.x} y={n.y} width={n.w} height={n.h} rx={n.rx} {...paint(n)} />;
    case 'circle':
      return <circle key={key} cx={n.cx} cy={n.cy} r={n.r} {...paint(n)} />;
    case 'line':
      return <line key={key} x1={n.x1} y1={n.y1} x2={n.x2} y2={n.y2} {...paint({ ...n, fill: 'none' })} />;
    case 'path':
      return <path key={key} d={n.d} {...paint(n)} />;
    case 'poly':
      return <polygon key={key} points={n.points.map((p) => p.join(',')).join(' ')} {...paint(n)} />;
    case 'text':
      return (
        <text
          key={key}
          x={n.x}
          y={n.y}
          fontSize={n.size}
          fontWeight={n.weight ?? 400}
          textAnchor={n.anchor ?? 'start'}
          fill={c(n.fill)}
          opacity={n.opacity}
          style={{ fontFamily: 'var(--font-ui), system-ui, sans-serif', fontVariantNumeric: 'tabular-nums' }}
        >
          {n.lines.map((l, i) => (
            <tspan key={i} x={n.x} dy={i === 0 ? 0 : (n.lh ?? 1.25) * n.size}>
              {l}
            </tspan>
          ))}
        </text>
      );
    case 'g': {
      const tr = `${n.x || n.y ? `translate(${n.x ?? 0} ${n.y ?? 0})` : ''}${n.rotate ? ` rotate(${n.rotate.join(' ')})` : ''}`.trim();
      return (
        <g key={key} transform={tr || undefined}>
          {n.children.map(renderNode)}
        </g>
      );
    }
  }
}

/**
 * `label` is the aria-label (a short name from the copy library); `description` is a plain-text equivalent of
 * what the picture says, kept in the page for screen readers.
 */
export function Drawing({ scene, label, description, className, maxWidth, decorative }: { scene: Scene; label: string; description?: string; className?: string; maxWidth?: number; decorative?: boolean }) {
  return (
    <figure className={className} style={{ margin: '0 auto', maxWidth: maxWidth ?? scene.w * 1.6, width: '100%' }}>
      <svg {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label })} viewBox={`0 0 ${scene.w} ${scene.h}`} width="100%" style={{ display: 'block', height: 'auto' }} preserveAspectRatio="xMidYMid meet">
        {scene.nodes.map(renderNode)}
      </svg>
      {description && !decorative ? <figcaption className="sr-only">{description}</figcaption> : null}
    </figure>
  );
}
