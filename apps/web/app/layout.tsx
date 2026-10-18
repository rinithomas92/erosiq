import type { Metadata, Viewport } from 'next';
import { Newsreader, Source_Sans_3 } from 'next/font/google';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { ThemeProvider } from '@/components/theme/theme-provider';
import './globals.css';

// Branding: Typography. Newsreader 400/500 for display and questions; Source Sans 3 400/600/700 for UI.
const newsreader = Newsreader({
  subsets: ['latin'],
  weight: ['400', '500'],
  style: ['normal', 'italic'],
  variable: '--font-newsreader',
  display: 'swap',
});
const sourceSans = Source_Sans_3({
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  variable: '--font-source-sans',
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

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FAF6F3' },
    { media: '(prefers-color-scheme: dark)', color: '#1C1219' },
  ],
};

// The CSP nonce from proxy.ts (Controls "Headers"); reading it renders pages per request, which a nonce needs.
export default async function RootLayout({ children }: { children: ReactNode }) {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    <html lang="en-IN" suppressHydrationWarning className={`${newsreader.variable} ${sourceSans.variable}`}>
      <body className="min-h-dvh">
        <ThemeProvider nonce={nonce}>{children}</ThemeProvider>
      </body>
    </html>
  );
}
