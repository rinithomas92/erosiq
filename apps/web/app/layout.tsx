import type { Metadata, Viewport } from 'next';
import { Newsreader, Plus_Jakarta_Sans } from 'next/font/google';
import { cookies, headers } from 'next/headers';
import type { ReactNode } from 'react';
import { ThemeProvider } from '@/components/theme/theme-provider';
import { ThemeScene } from '@/components/theme/theme-slots';
import { getCurrentUser } from '@/server/auth/session';
import { DECOR_KEY, THEMES, THEME_KEY, pickDecor, pickTheme } from '@/themes';
import { SiteFooter } from '@/components/shell/site-footer';
import { SiteHeader } from '@/components/shell/site-header';
import { SkipLink } from '@/components/shell/skip-link';
import './globals.css';

// Typography (D-082): Newsreader (variable, optical sizes, with italic) for display and questions; Plus Jakarta
// Sans (variable weight) for UI. Self-hosted by next/font, with metric-matched fallbacks so nothing shifts.
const newsreader = Newsreader({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  axes: ['opsz'],
  variable: '--font-display',
  display: 'swap',
});
const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-ui',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'),
  title: { default: 'ErosIQ — Understand your connection, together', template: '%s · ErosIQ' },
  description:
    'A private compatibility assessment for two people who already know each other. You each answer privately, then both see the same Compatibility Map. It describes how your answers line up; it doesn’t predict whether a relationship will work.',
  applicationName: 'ErosIQ',
  appleWebApp: { capable: true, title: 'ErosIQ', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
  openGraph: { type: 'website', siteName: 'ErosIQ', title: 'ErosIQ — Understand your connection, together' },
};

/** The theme the server paints: the account's saved theme wins, then this browser's cookie, then Sweetheart. */
async function paintedTheme() {
  const [jar, user] = await Promise.all([cookies(), getCurrentUser().catch(() => null)]);
  const id = pickTheme(user?.theme, jar.get(THEME_KEY)?.value);
  const decor = pickDecor(user?.decor, jar.get(DECOR_KEY)?.value);
  return { id, decor, accountTheme: user?.theme ?? null, accountDecor: user?.decor ?? null, signedIn: Boolean(user) };
}

export async function generateViewport(): Promise<Viewport> {
  const { id } = await paintedTheme();
  return { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: THEMES[id].chrome };
}

// The CSP nonce from proxy.ts (Controls "Headers"); reading it renders pages per request, which a nonce needs.
export default async function RootLayout({ children }: { children: ReactNode }) {
  const [nonce, painted] = await Promise.all([headers().then((h) => h.get('x-nonce') ?? undefined), paintedTheme()]);
  return (
    <html lang="en-IN" data-theme={painted.id} data-decor={painted.decor} suppressHydrationWarning className={`${newsreader.variable} ${jakarta.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <ThemeProvider nonce={nonce} initial={painted.id} accountTheme={painted.accountTheme} accountDecor={painted.accountDecor} signedIn={painted.signedIn}>
          <ThemeScene />
          {/* One header and one footer on every page, signed in or not (D-092). */}
          <SkipLink />
          <SiteHeader />
          <div className="flex flex-1 flex-col">{children}</div>
          <SiteFooter />
        </ThemeProvider>
      </body>
    </html>
  );
}
