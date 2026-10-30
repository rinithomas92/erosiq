import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { MomentPage } from '@/components/theme/theme-slots';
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
// One panel only (UI brief, Screen 1 row 2): heading and picker share it.
export default async function VibePage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const [{ next }, jar, user] = await Promise.all([searchParams, cookies(), getCurrentUser().catch(() => null)]);
  return (
    <main id="main" className="mx-auto flex w-full max-w-app flex-1 flex-col items-center px-4 py-6 sm:px-8 sm:py-8">
      <MomentPage />
      <div className="w-full rounded-card border border-line/50 bg-(--surface) px-4 pb-0 shadow-[0_24px_48px_rgba(0,0,0,0.08)] sm:px-6">
        <ThemePicker signedIn={Boolean(user)} hasChoice={isThemeId(jar.get(THEME_KEY)?.value)} next={safeNext(next)} />
      </div>
    </main>
  );
}
