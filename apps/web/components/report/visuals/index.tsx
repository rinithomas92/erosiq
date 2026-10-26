import type { PublicScore } from '@/server/loaders/couple-report';
import { t } from '@erosiq/content';
import { Drawing } from '../draw/dom';
import { fmtRange, int } from '@/lib/report/fmt';
import {
  blocksVs50,
  blocksWaterfall,
  bridgeScene,
  fitDotsScene,
  flowerScene,
  gaugeScene,
  patternLoopScene,
  priorityMapScene,
  scoreRingScene,
  seesawScene,
  signalBarsScene,
  splitBarScene,
  type Block,
  type FlowerPetal,
  type MapItem,
} from './charts';
import { areaScene, coverScene, emptyScene, explainerScene, type SceneArea, type SceneState } from './illustrations';

// React wrappers: every drawing is role="img" with an aria-label from the copy library and a visually hidden
// text equivalent. The scenes themselves live in charts.ts and illustrations.ts.

type Score = PublicScore | null;
const say = (s: Score) => (s && s.numeric ? (s.lo === s.hi ? `${int(s.score)} out of 100, held at ${int(s.hi)}` : `${int(s.score)} out of 100, somewhere between ${int(s.lo)} and ${int(s.hi)}`) : s ? `${s.band ?? t('SIGNAL.NONE.LABEL')}. ${t('GATE.NUMBER')}` : t('GATE.NOT_ENOUGH'));

export function ScoreGauge({ score, className }: { score: Score; className?: string }) {
  const word = score?.band ?? null;
  return <Drawing className={className} scene={gaugeScene(score, word)} label={t('CH.1.GLANCE', { score: score && score.numeric ? int(score.score) : 'not shown' })} description={say(score)} maxWidth={360} />;
}

export function BridgeArrows({ a, b, ab, ba, className }: { a: string; b: string; ab: Score; ba: Score; className?: string }) {
  return (
    <Drawing
      className={className}
      scene={bridgeScene(a, b, ab, ba)}
      label={`${t('BIG.ARROW.AB', { a, b })}; ${t('BIG.ARROW.BA', { a, b })}`}
      description={`${t('BIG.ARROW.AB', { a, b })}: ${say(ab)}. ${t('BIG.ARROW.BA', { a, b })}: ${say(ba)}.`}
      maxWidth={420}
    />
  );
}

export function AreaFlower({ petals, a, b, className }: { petals: (FlowerPetal & { name: string })[]; a: string; b: string; className?: string }) {
  return (
    <Drawing
      className={className}
      scene={flowerScene(petals, a, b)}
      label={t('FLOWER.ALT')}
      description={petals.map((p) => `${p.name}. ${t('FLOWER.HALF.AB', { a, b })}: ${say(p.ab)}. ${t('FLOWER.HALF.BA', { a, b })}: ${say(p.ba)}.`).join(' ')}
      maxWidth={440}
    />
  );
}

export function SplitBar({ area, a, b, ab, ba, together, className }: { area: string; a: string; b: string; ab: Score; ba: Score; together: Score; className?: string }) {
  const f = (s: Score) => (s && s.numeric ? String(int(s.score)) : t('BAND.ONLY'));
  return (
    <Drawing
      className={className}
      scene={splitBarScene(a, b, ab, ba, together)}
      label={t('AREA.SPLIT.ALT', { area, a, b, ab: f(ab), ba: f(ba), together: f(together) })}
      description={t('AREA.SPLIT.ALT', { area, a, b, ab: f(ab), ba: f(ba), together: f(together) })}
      maxWidth={420}
    />
  );
}

export function FitDots({ state, facet }: { state: 'ALIGNED' | 'CLOSE' | 'DIFFERENT' | 'FAR'; facet: string }) {
  const label = t(`FIT.${state}.LABEL`);
  return <Drawing decorative scene={fitDotsScene(state)} label={t('FIT.ALT', { facet, label })} maxWidth={60} className="inline-block !w-[60px] align-middle" />;
}

export function Seesaw({ a, b, gapPoints, className }: { a: string; b: string; gapPoints: number; className?: string }) {
  return <Drawing className={className} scene={seesawScene(a, b, gapPoints)} label={t('BAL.SEESAW.ALT')} description={t('BAL.SEESAW.ALT')} maxWidth={380} />;
}

export function SignalBars({ grade, className }: { grade: 'High' | 'Medium' | 'Low' | null; className?: string }) {
  const label = t(`SIGNAL.${grade ?? 'NONE'}.LABEL`);
  return <Drawing decorative className={className} scene={signalBarsScene(grade)} label={t('SIGNAL.ALT', { label })} maxWidth={44} />;
}

export function BuildingBlocks({ items, className }: { items: Block[]; className?: string }) {
  const d = items.map((i) => `${i.label}: ${i.value === null ? t('BAND.ONLY') : int(i.value)}`).join('. ');
  return <Drawing className={className} scene={blocksVs50(items)} label={t('BLOCKS.ALT')} description={d} maxWidth={420} />;
}

export function Waterfall({ base, steps, total, className }: { base: number; steps: { label: string; points: number }[]; total: number; className?: string }) {
  const d = `Typical ${int(base)}. ${steps.map((s) => `${s.label} ${s.points >= 0 ? 'adds' : 'takes'} ${Math.abs(s.points).toFixed(1)}`).join('. ')}. Your score ${int(total)}.`;
  return <Drawing className={className} scene={blocksWaterfall(base, steps, total)} label={t('BLOCKS.ALT')} description={d} maxWidth={420} />;
}

export function PriorityMap2x2({ items, label, className }: { items: MapItem[]; label: string; className?: string }) {
  return <Drawing className={className} scene={priorityMapScene(items)} label={label} description={items.map((i) => `${i.code}: ${t(`QUAD.${i.quadrant}`)}`).join('. ')} maxWidth={360} />;
}

export function PatternLoop({ id, a, b, className }: { id: 'pursue_withdraw' | 'attachment' | 'support' | 'closeness'; a: string; b: string; className?: string }) {
  const steps = [1, 2, 3, 4].map((n) => t(`LOOP.${id}.${n}` as 'LOOP.support.1', { a, b })) as [string, string, string, string];
  return <Drawing className={className} scene={patternLoopScene(steps)} label={t(`LOOP.${id}.TITLE`)} description={steps.map((s, i) => `${i + 1}. ${s}`).join(' ')} maxWidth={380} />;
}

export function ScoreRing({ score, label, className }: { score: Score; label: string; className?: string }) {
  return <Drawing className={className} scene={scoreRingScene(score, score?.band ?? null)} label={t('PN.RING.ALT', { label, score: score && score.numeric ? int(score.score) : 'not shown' })} description={say(score)} maxWidth={140} />;
}

export function AreaScene({ area, state, className }: { area: SceneArea; state: SceneState; className?: string }) {
  const alt = t(`ILLUS.${area}.${state}.ALT`);
  return <Drawing className={className} scene={areaScene(area, state)} label={alt} description={alt} maxWidth={360} />;
}

export function Explainer({ n, className }: { n: 1 | 2 | 3 | 4; className?: string }) {
  const alt = t(`ILLUS.HOW.${n}.ALT`);
  return <Drawing className={className} scene={explainerScene(n)} label={alt} description={alt} maxWidth={240} />;
}

export function CoverArt({ a, b, className }: { a: string; b: string; className?: string }) {
  return <Drawing className={className} scene={coverScene(a, b)} label={t('ILLUS.COVER.ALT')} description={t('ILLUS.COVER.ALT')} maxWidth={360} />;
}

export function EmptyArt({ className }: { className?: string }) {
  return <Drawing className={className} scene={emptyScene()} label={t('ILLUS.EMPTY.ALT')} description={t('ILLUS.EMPTY.ALT')} maxWidth={200} />;
}

export { fmtRange };
