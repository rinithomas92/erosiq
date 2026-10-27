import Link from 'next/link';
import { Check, ShieldCheck } from 'lucide-react';
import { DIMENSIONS, REPORT_PRICE_PAISE } from '@erosiq/content';
import { MomentPage, PairBanner, ThemeMoment } from '@/components/theme/theme-slots';
import { Button } from '@/components/ui/button';
import { ExampleMap } from '@/components/marketing/example-map';

// 01 · Landing "/" (Branding wireframe 01): value proposition, how it works, six dimensions, privacy,
// pricing. Adds Log in and a "doesn't predict" trust line (Branding: All pages, row 01).

const price = `₹${(REPORT_PRICE_PAISE / 100).toLocaleString('en-IN')}`;

const STEPS = [
  {
    title: 'Answer privately',
    // TODO(Branding wireframe 01 "About [15–20] minutes"): replace with measured median time from the
    // closed beta. Kept bracketed so nobody mistakes it for a measured figure (docs/decisions.md D-008).
    body: 'About [15–20] minutes. Who you are, what you want, and what you won’t accept. Save and come back anytime.',
  },
  { title: 'Invite one person', body: 'Send a private link to someone you already know. You can invite before you finish.' },
  {
    title: 'See your shared map',
    body: 'Once you’ve both finished, you both see the same overall result, six dimensions, and any important considerations.',
  },
  { title: 'Go deeper (optional)', body: 'One purchase unlocks a personalised report for each of you.' },
];

// Short descriptions from the Landing wireframe's six-dimension cards.
const DIM_BLURBS: Record<string, string> = {
  INT: 'Conversation depth, curiosity, openness to ideas.',
  PSY: 'Emotional availability, reassurance, communication needs.',
  AFF: 'Closeness, affection, personal space, expectations.',
  VAL: 'Family, career, children, money, future plans.',
  CON: 'Directness, cooling off, apology, repair.',
  SPI: 'Importance, practice, openness to difference.',
};

const PRIVACY = [
  ['Your raw answers stay yours.', 'The other person only sees shared results, never what you chose.'],
  ['Every connection is separate.', 'Nobody can see who else you’ve compared with.'],
  ['No swiping, no feed, no location.', 'ErosIQ is for people who’ve already met.'],
  ['Delete anytime.', 'Deleting your account removes your answers and profile for good.'],
] as const;

const FAQ = [
  [
    'Does ErosIQ tell us if we’ll work out?',
    'No. It describes how your two sets of answers line up today, across six areas. What you do with that is yours to decide — it’s a starting point for a conversation.',
  ],
  [
    'What will the other person see?',
    'The same Compatibility Map you see: an overall band, six dimension bands, and whether an important consideration exists. Never your answers, priorities or boundaries.',
  ],
  [
    'Is this a dating app?',
    'No. There’s no discovery, chat or feed. ErosIQ is for two people who already know each other, or are getting to.',
  ],
  ['Who can use it?', 'Anyone 18 or over, with any gender or orientation. The questions and the maths are the same for every pair.'],
  [
    'What if they’d rather not?',
    'They can decline, and nothing is shared. We never nudge anyone who hasn’t said yes.',
  ],
] as const;

const fade = (ms: number) => ({ animationDelay: `${ms}ms` });

export default function LandingPage() {
  return (
    <>
      {/* Hero */}
      <MomentPage />
      <PairBanner className="pt-6" />
      <section className="mx-auto grid max-w-app items-center gap-12 px-4 pt-12 pb-20 sm:px-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-16 lg:pt-24 lg:pb-28">
        <div className="flex min-w-0 flex-col gap-6">
          <ThemeMoment name="hero" caption={false} className="hidden items-start lg:flex" />
          <p className="animate-fade-up text-small font-bold tracking-[0.08em] text-muted uppercase" style={fade(0)}>
            Private compatibility for two people who know each other
          </p>
          <h1
            className="animate-fade-up font-display text-[44px] leading-[1.04] font-normal tracking-[-0.02em] sm:text-hero"
            style={fade(60)}
          >
            Understand your connection, together.
          </h1>
          <p className="animate-fade-up max-w-[560px] text-lead text-muted" style={fade(120)}>
            You each answer a private assessment. ErosIQ compares them across six dimensions and gives you both the
            same Compatibility Map — a place to start an honest conversation.
          </p>
          <div className="animate-fade-up flex flex-col gap-3 sm:flex-row" style={fade(180)}>
            <Button asChild>
              <Link href="/sign-up">Get started — it’s free</Link>
            </Button>
            <Button asChild variant="secondary">
              <a href="#how">See how it works</a>
            </Button>
          </div>
          <p className="animate-fade-up flex items-start gap-2 text-label text-muted" style={fade(240)}>
            <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={1.8} />
            Your answers are never shown to the other person. ErosIQ doesn’t predict whether a relationship will work.
          </p>
        </div>
        <div className="animate-fade-up min-w-0" style={fade(200)}>
          <ExampleMap />
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-20 border-y border-line bg-surface py-20 lg:py-24">
        <div className="mx-auto flex max-w-app flex-col gap-10 px-4 sm:px-8">
          <h2 className="font-display text-h1 font-normal tracking-[-0.01em]">How it works</h2>
          <ol className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex flex-col gap-3">
                <span aria-hidden className="tabular grid size-9 place-items-center rounded-full border-[1.5px] border-fg text-label font-bold">
                  {i + 1}
                </span>
                <h3 className="font-display text-title font-medium">{s.title}</h3>
                <p className="text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Six dimensions */}
      <section className="mx-auto flex max-w-app flex-col gap-8 px-4 py-20 sm:px-8 lg:py-24">
        <h2 className="font-display text-h1 font-normal tracking-[-0.01em]">Six dimensions, equally weighted on screen</h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {DIMENSIONS.map((d, i) => (
            <li key={d.key} className="flex gap-4 rounded-card border border-line bg-surface p-6">
              <span aria-hidden className="tabular grid size-9 shrink-0 place-items-center rounded-full border-[1.5px] border-fg text-small font-bold">
                0{i + 1}
              </span>
              <div className="flex flex-col gap-1">
                <h3 className="font-display text-title font-medium">{d.name}</h3>
                <p className="text-muted">{DIM_BLURBS[d.key]}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="text-muted">Plus a separate check on non-negotiables. It’s never averaged into the result.</p>
      </section>

      {/* Privacy */}
      <section id="privacy" className="scroll-mt-20 bg-tint py-20 lg:py-24">
        <div className="mx-auto grid max-w-app gap-10 px-4 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
          <div className="flex flex-col gap-4">
            <h2 className="font-display text-h1 font-normal tracking-[-0.01em]">Private by design</h2>
            <p className="text-lead text-muted">Trust comes from what we do with your answers, not from how the page looks.</p>
          </div>
          <ul className="flex flex-col gap-5">
            {PRIVACY.map(([lead, rest]) => (
              <li key={lead} className="flex gap-3.5">
                <Check aria-hidden className="mt-1 size-5 shrink-0" strokeWidth={2} />
                <p>
                  <strong className="font-semibold">{lead}</strong> {rest}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Pricing + FAQ */}
      <section id="pricing" className="mx-auto flex max-w-app scroll-mt-20 flex-col gap-12 px-4 py-20 sm:px-8 lg:py-24">
        <div className="grid gap-5 md:grid-cols-2">
          <div className="flex flex-col gap-3 rounded-card border border-line bg-surface p-7">
            <p className="text-small font-bold tracking-[0.08em] text-muted uppercase">Free</p>
            <h3 className="font-display text-h2 font-normal">Compatibility Map</h3>
            <p className="text-muted">Overall band, six dimension bands, and whether an important consideration exists.</p>
          </div>
          {/* Plum border, not Burgundy: Burgundy is reserved for the Map upsell and Unlock (D-009). */}
          <div className="flex flex-col gap-3 rounded-card border-2 border-fg bg-surface p-7">
            <p className="text-small font-bold tracking-[0.08em] text-muted uppercase">
              <span className="tabular">{price}</span> · one purchase, both of you
            </p>
            <h3 className="font-display text-h2 font-normal">Personalised reports</h3>
            <p className="text-muted">
              Your perspective, six deep-dives, where you align, what’s worth talking about, and boundaries — written
              for each of you.
            </p>
          </div>
        </div>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
          <h2 className="font-display text-h1 font-normal tracking-[-0.01em]">Questions</h2>
          <div className="flex flex-col">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group border-b border-line py-1 first:border-t">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-md py-3 font-semibold [&::-webkit-details-marker]:hidden">
                  {q}
                  <span aria-hidden className="text-h3 leading-none font-normal transition-transform duration-200 group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="max-w-[60ch] pb-5 text-muted">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
