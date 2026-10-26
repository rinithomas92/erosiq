import type { Metadata } from 'next';
import Link from 'next/link';
import { Eye, Scale, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';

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
      <section className="flex max-w-[70ch] flex-col gap-4">
        <p className="text-small font-bold tracking-[0.08em] text-muted uppercase">Who we are</p>
        <h1 className="font-display text-h1 font-normal">A calmer way to understand a connection</h1>
        <p className="text-lead text-muted">
          ErosIQ is a private compatibility assessment for two people who already know each other, have matched, or are thinking about
          it. It isn’t a dating app: there’s no browsing, chat or feed. You each answer once, privately, and then see the same
          Compatibility Index.
        </p>
        <p className="text-muted">
          We built it because the most useful conversations in a relationship often start with a clear picture of where two people
          already agree and where they see things differently. Our method rests on published relationship research, and every
          modelling choice is written down and versioned.
        </p>
      </section>
      <ul className="grid gap-4 sm:grid-cols-3">
        {PRINCIPLES.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex flex-col gap-3 rounded-card border border-line bg-surface p-6">
            <Icon aria-hidden className="size-6" strokeWidth={1.8} />
            <h2 className="font-display text-title font-medium">{title}</h2>
            <p className="text-muted">{text}</p>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/sign-up">Get started</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/#how">How it works</Link>
        </Button>
      </div>
    </div>
  );
}
