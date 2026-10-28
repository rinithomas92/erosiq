import Link from 'next/link';
import { PageFrame } from '@/components/shell/page-frame';
import { HandsHeart } from '@/components/theme/couple-art';
import { MomentPage } from '@/components/theme/theme-slots';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <PageFrame>
      <MomentPage />
      <main id="main" className="mx-auto flex min-h-[60dvh] max-w-question flex-col items-start justify-center gap-5 px-4 py-24 sm:px-8">
        <p className="text-label font-bold ui-label">Page not found</p>
        <h1 className="font-display text-h1 font-normal">This page isn&apos;t here.</h1>
        <p className="text-lead text-muted">It may have moved, or it isn&apos;t open yet. Nothing you saved is lost.</p>
        <HandsHeart className="max-w-[240px] self-center" />
        <Button asChild>
          <Link href="/">Back to ErosIQ</Link>
        </Button>
      </main>
    </PageFrame>
  );
}
