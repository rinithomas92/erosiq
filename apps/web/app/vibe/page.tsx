import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { MomentPage, PairBanner } from '@/components/theme/theme-slots';
import { ThemePicker } from '@/components/theme/theme-picker';
import { getCurrentUser } from '@/server/auth/session';
import { isThemeId, THEME_KEY } from '@/themes';

export const metadata: Metadata = { title: 'Choose your vibe' };

/** Only a path on this site: anything else (a full URL, a protocol-relative link) falls back to the landing page. */
function safeNext(v: string | string[] | undefined): string {
  const s = Array.isArray(v) ? v[0] : v;
  return s && s.startsWith('/') && !s.startsWith('//') && !s.startsWith('/vibe') ? s : '/';
}

// The very first screen on a first visit, and reachable later from Settings and the header palette icon.
export default async function VibePage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const [{ next }, jar, user] = await Promise.all([searchParams, cookies(), getCurrentUser().catch(() => null)]);
  return (
    <main id="main" className="mx-auto flex w-full max-w-app flex-1 flex-col items-center gap-6 px-4 py-8 sm:px-8 sm:py-12">
      <MomentPage />
      <PairBanner />
      <div className="flex w-full max-w-3xl flex-col items-center gap-2 rounded-card border border-line bg-surface px-6 py-6 text-center">
        <h1 className="font-display text-h1 heading-weight">Choose your vibe</h1>
        <p className="max-w-prose text-lead text-muted">Pick the look that feels right for you. You can change it any time, and your partner picks their own.</p>
      </div>
      <div className="w-full rounded-card border border-line bg-surface p-4 sm:p-6">
        <ThemePicker signedIn={Boolean(user)} hasChoice={isThemeId(jar.get(THEME_KEY)?.value)} next={safeNext(next)} />
      </div>
    </main>
  );
}
