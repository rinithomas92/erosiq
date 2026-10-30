import Link from 'next/link';
import { PageFrame } from '@/components/shell/page-frame';
import { Envelope } from '@/components/art/line-art';
import { MomentPage } from '@/components/theme/theme-slots';
import { Button } from '@/components/ui/button';
import { Eyebrow } from '@/components/ui/eyebrow';

// Centred as a deliberate empty state (UI brief 14.1); the way-out links sit under the button (14.2).
export default function NotFound() {
  return (
    <PageFrame>
      <MomentPage />
      <main id="main" className="mx-auto flex min-h-[60dvh] max-w-question flex-col items-center justify-center gap-5 px-4 py-24 text-center sm:px-8">
        <Eyebrow className="mb-0">Page not found</Eyebrow>
        <h1 className="font-display text-h1 font-normal">This page isn&apos;t here.</h1>
        <p className="max-w-[480px] text-lead text-muted">It may have moved, or it isn&apos;t open yet. Nothing you saved is lost.</p>
        <Envelope title="A letter that got lost on the way" size={240} draw />
        <Button asChild>
          <Link href="/">Back to ErosIQ</Link>
        </Button>
        <nav aria-label="Other places" className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-[15px] font-semibold">
          <Link href="/home" className="underline-offset-4 hover:underline">Home</Link>
          <Link href="/assessment/me" className="underline-offset-4 hover:underline">My assessment</Link>
          <Link href="/privacy#contact" className="underline-offset-4 hover:underline">Contact us</Link>
        </nav>
      </main>
    </PageFrame>
  );
}
