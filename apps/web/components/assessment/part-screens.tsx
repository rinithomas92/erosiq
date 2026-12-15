'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, Clock, Compass, Heart, Info, Lightbulb, MessagesSquare, ShieldCheck, Sparkles, Users, type LucideIcon } from 'lucide-react';
import { MomentPage, PairBanner, ThemeMoment } from '@/components/theme/theme-slots';
import { useVibe } from '@/components/theme/use-vibe';
import { Button } from '@/components/ui/button';
import { StickyActions } from '@/components/ui/sticky-actions';
import { isOptional, isPartComplete, isTouched, PARTS, part, partIndex, partQuestions, resumeIndex, type PartSlug } from '@/lib/assessment/flow';
import { LineArt } from '@/components/art/line-art';
import type { ArtName } from '@/components/art/art-markup';
import { AssessmentFrame } from './assessment-shell';
import { useEditor } from './editor-provider';

export const PART_ICONS: Record<PartSlug, LucideIcon> = {
  intellectual: Lightbulb,
  psychological: Users,
  intimacy: Heart,
  values: Compass,
  conflict: MessagesSquare,
  spiritual: Sparkles,
  needs: ShieldCheck,
  priorities: Check,
};

const eyebrow = 'ui-label';

// One spot drawing per part where the v3 set has one; the rest keep their icon until their drawings are made.
const SPOT: Partial<Record<PartSlug, ArtName>> = { intellectual: 'rabbit-hole', values: 'gramophone', needs: 'heart-lock' };

function firstScreen(slug: PartSlug, hasQuestions: boolean) {
  if (slug === 'priorities') return '/assessment/priorities';
  return hasQuestions ? `/assessment/${slug}/1` : `/assessment/${slug}/done`;
}

/** 09 · Section intro  /assessment/:section (wireframe 09). */
export function SectionIntro({ slug }: { slug: PartSlug }) {
  const { ctx } = useEditor();
  const p = part(slug)!;
  const Icon = PART_ICONS[slug];
  const qs = partQuestions(slug, ctx);
  const required = qs.filter((q) => !isOptional(q)).length;
  const started = qs.some((q) => isTouched(q, ctx.answers));
  const href = started ? `/assessment/${slug}/${resumeIndex(slug, ctx)}` : firstScreen(slug, qs.length > 0);
  const n = partIndex(slug) + 1;
  return (
    <AssessmentFrame part={slug}>
      <div className="flex flex-wrap items-center gap-8 lg:pt-10">
      <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-5">
        <p className={eyebrow}>{`Part ${n} of ${PARTS.length}`}</p>
        {!SPOT[slug] && (
          <span aria-hidden className="grid size-[72px] place-items-center rounded-full bg-tint">
            <Icon className="size-[34px]" strokeWidth={1.6} />
          </span>
        )}
        <h1 className="animate-fade-up font-display text-[48px] leading-[1.1] font-normal">{p.title}</h1>
        <p className="max-w-[560px] text-lead text-muted">{p.blurb}</p>
        <p className="flex items-center gap-2 text-[14px] text-muted">
          <Clock aria-hidden className="size-4" />
          {qs.length} questions
          {qs.length > required ? ` · ${qs.length - required} optional` : ''}
          {` · about ${Math.max(1, Math.round(qs.length * 0.3))} min`}
          {slug === 'needs' ? ', then one page on qualities and boundaries' : ''}
        </p>
        <StickyActions>
          <Button asChild className="w-full md:w-auto">
            <Link href={href}>{started ? 'Continue section' : 'Start section'}</Link>
          </Button>
        </StickyActions>
      </div>
      {SPOT[slug] && <LineArt name={SPOT[slug]} size={220} draw title={p.title} className="min-w-0 flex-[0_1_220px]" />}
      </div>
    </AssessmentFrame>
  );
}

/** 12 · Sensitive notice (PRD; Branding page 12): shown before Intimacy & Affection, with who sees what. */
export function SensitiveNotice() {
  const { ctx, flush } = useEditor();
  const router = useRouter();
  const slug: PartSlug = 'intimacy';
  const qs = partQuestions(slug, ctx);
  const started = qs.some((q) => isTouched(q, ctx.answers));
  const n = partIndex(slug) + 1;
  return (
    <AssessmentFrame part={slug}>
      <section aria-labelledby="sn" className="flex flex-col gap-5 rounded-card border-2 border-fg bg-surface p-6 sm:p-8">
        <p className={eyebrow}>Before section {n}</p>
        <h1 id="sn" className="font-display text-h2 font-normal sm:text-h1">
          The next questions are more personal
        </h1>
        <p className="text-lead text-muted">
          They cover affection, closeness, personal space and intimacy expectations. Take your time and answer somewhere you feel comfortable.
        </p>
        <ul className="flex list-disc flex-col gap-2 pl-6">
          <li>Your answers are never shown to the other person, word for word or otherwise.</li>
          <li>Only a combined, derived result for this area appears on your shared map.</li>
          <li>Every question here can be skipped, and you can stop and come back. Your place is saved.</li>
        </ul>
        <StickyActions className="flex flex-wrap gap-3">
          <Button asChild className="flex-1 md:flex-none">
            <Link href={`/assessment/${slug}/${started ? resumeIndex(slug, ctx) : 1}`}>I’m ready</Link>
          </Button>
          <Button
            variant="secondary"
            onClick={async () => {
              await flush();
              router.push('/home');
            }}
          >
            Take a break
          </Button>
        </StickyActions>
      </section>
    </AssessmentFrame>
  );
}

/** 13 · Section complete (wireframe 13). No confetti: a check, overall progress and what comes next. */
export function SectionComplete({ slug }: { slug: PartSlug }) {
  const { ctx, flush } = useEditor();
  const { config } = useVibe();
  const router = useRouter();
  const p = part(slug)!;
  const i = partIndex(slug);
  const next = PARTS[i + 1];
  const done = PARTS.filter((x) => isPartComplete(x.slug, ctx)).length;
  const complete = isPartComplete(slug, ctx);
  return (
    <AssessmentFrame part={slug}>
      <div className="flex flex-col gap-5 lg:pt-10">
        <MomentPage />
        <PairBanner />
        <ThemeMoment name="section-complete" caption={false} className="self-start" />
        <p className="self-start rounded-button border border-line bg-tint px-4 py-2 font-display text-lead text-fg italic">{config.copy.sectionComplete(i + 1)}</p>
        <p className={eyebrow}>{`Part ${i + 1} of ${PARTS.length} complete`}</p>
        <h1 className="font-display text-h1 font-normal">{p.title} — done</h1>
        <div className="flex max-w-[420px] flex-col gap-2">
          <div className="flex justify-between text-label font-semibold">
            <span>Overall</span>
            <span className="tabular">
              {done} of {PARTS.length} parts
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Assessment progress"
            aria-valuemin={0}
            aria-valuemax={PARTS.length}
            aria-valuenow={done}
            aria-valuetext={`${done} of ${PARTS.length} parts`}
            className="h-2.5 overflow-hidden rounded-full border border-ctl"
          >
            <div className="h-full rounded-full bg-action" style={{ width: `${(done / PARTS.length) * 100}%` }} />
          </div>
        </div>
        {!complete && (
          <p className="flex gap-2 text-label text-muted">
            <Info aria-hidden className="mt-0.5 size-4 shrink-0" />A few required questions in this section are still unanswered. You can come back to them any time
            before you finish.
          </p>
        )}
        {next && (
          <p className="text-lead text-muted">
            Next: <b className="text-fg">{next.title}</b> — {next.nextUp}
          </p>
        )}
        <StickyActions className="flex flex-wrap gap-3">
          {next && (
            <Button asChild className="flex-1 md:flex-none">
              <Link href={`/assessment/${next.slug}`}>Continue</Link>
            </Button>
          )}
          <Button
            variant="secondary"
            onClick={async () => {
              await flush();
              router.push('/home');
            }}
          >
            Pause here
          </Button>
        </StickyActions>
      </div>
    </AssessmentFrame>
  );
}
