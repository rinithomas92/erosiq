import type { Metadata } from 'next';
import Link from 'next/link';
import { Eye, Scale, Shield } from 'lucide-react';
import { Polaroids } from '@/components/art/line-art';
import { Button } from '@/components/ui/button';
import { Eyebrow } from '@/components/ui/eyebrow';

export const metadata: Metadata = { title: 'Who we are' };

const PRINCIPLES = [
  {
    icon: Shield,
    title: 'Private by design',
    text: 'You each answer on your own. Your partner never sees your answers, priorities or limits, only how the two of you line up.',
  },
  {
    icon: Scale,
    title: 'Describes, never forecasts',
    text: 'ErosIQ shows how two sets of answers line up today. It can’t tell you whether a relationship will work, and it never pretends to.',
  },
  {
    icon: Eye,
    title: 'Every number explained',
    text: 'Each score in your report comes with the answers that moved it, so nothing is a black box.',
  },
];

// Who we are (D-092): a public page linked from the header and footer.
export default function AboutPage() {
  return (
    <div className="mx-auto flex max-w-app flex-col gap-12 px-4 py-14 sm:px-8 sm:py-20">
      <div className="flex flex-wrap items-center gap-10">
      <section className="flex min-w-0 max-w-[70ch] flex-[1_1_420px] flex-col gap-4">
        <Eyebrow>Who we are</Eyebrow>
        <h1 className="font-display text-h1 font-normal">A calmer way to understand a connection</h1>
        <p className="max-w-[640px] text-lead text-muted">A private compatibility assessment for two people who already know each other. Not a dating app.</p>
        <p className="max-w-[640px] text-[17px] text-muted">
          There’s no browsing, chat or feed. You each answer once, privately, and then see the same Compatibility Index. We built it because the most useful
          conversations in a relationship often start with a clear picture of where two people already agree and where they see things differently.{' '}
          <Link href="/method" className="font-semibold underline">
            Our method rests on published relationship research
          </Link>
          , and every modelling choice is written down and versioned.
        </p>
      </section>
      <Polaroids title="A few polaroid photographs" size={300} draw className="min-w-0 flex-[0_1_300px]" />
      </div>
      <ul className="grid gap-4 sm:grid-cols-3">
        {PRINCIPLES.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex flex-col gap-3 rounded-card border border-line bg-surface p-6">
            <span aria-hidden className="grid size-14 place-items-center rounded-full bg-tint">
              <Icon className="size-8" strokeWidth={1.6} />
            </span>
            <h2 className="font-display text-[22px] font-medium">{title}</h2>
            <p className="text-base text-muted">{text}</p>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/#how">See how it works</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/method">Read our method</Link>
        </Button>
      </div>
    </div>
  );
}
