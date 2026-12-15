'use client';

import { ThemeProvider as NextThemesProvider, useTheme } from 'next-themes';
import { createContext, useEffect, type ReactNode } from 'react';
import { saveDecor, saveTheme } from '@/server/actions/theme';
import { THEME_IDS, THEME_KEY, THEMES, isThemeId, type ThemeId } from '@/themes';

/** The theme the server painted; use-vibe shows it until the browser's own choice is known, so hydration matches. */
export const InitialThemeContext = createContext<ThemeId>('sweetheart');

/** Cookie copy of the choice, so the server can paint the right theme and the first-visit gate can see it. */
export function writeThemeCookie(id: ThemeId) {
  document.cookie = `${THEME_KEY}=${id}; path=/; max-age=31536000; samesite=lax`;
}

/** Set when a theme is picked while signed out, so the next sign-in saves that pick to the account instead of losing it. */
const PENDING_KEY = 'erosiq-theme-pending';
const pendingSet = (on: boolean) => {
  document.cookie = on ? `${PENDING_KEY}=1; path=/; max-age=31536000; samesite=lax` : `${PENDING_KEY}=; path=/; max-age=0; samesite=lax`;
};
export const markPendingTheme = () => pendingSet(true);
const hasPending = () => document.cookie.split('; ').some((c) => c === `${PENDING_KEY}=1`);

/**
 * next-themes with data-theme and the seven ids. enableSystem is off ("system" only knows light and dark); the
 * first-visit preselection from the device lives in the picker. Also pauses ambient motion while the tab is hidden
 * and makes the account's saved theme win over the browser's (Neon follows the person across devices).
 */
export function ThemeProvider({
  children,
  initial,
  accountTheme,
  accountDecor,
  signedIn,
  nonce,
}: {
  children: ReactNode;
  initial: ThemeId;
  accountTheme: string | null;
  accountDecor: string | null;
  signedIn: boolean;
  nonce?: string | undefined;
}) {
  return (
    <NextThemesProvider
      attribute="data-theme"
      themes={[...THEME_IDS]}
      defaultTheme={initial}
      enableSystem={false}
      storageKey={THEME_KEY}
      disableTransitionOnChange
      nonce={nonce}
    >
      <InitialThemeContext value={initial}>
        <ThemeRuntime accountTheme={accountTheme} accountDecor={accountDecor} signedIn={signedIn} />
        {children}
      </InitialThemeContext>
    </NextThemesProvider>
  );
}

function ThemeRuntime({ accountTheme, accountDecor, signedIn }: { accountTheme: string | null; accountDecor: string | null; signedIn: boolean }) {
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    const el = document.documentElement;
    const sync = () => (document.hidden ? el.setAttribute('data-hidden', '') : el.removeAttribute('data-hidden'));
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);

  // The browser chrome (status bar, address bar) follows the theme chosen on the client, not just the one the server painted.
  useEffect(() => {
    if (!isThemeId(theme)) return;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }
    meta.content = THEMES[theme].chrome;
  }, [theme]);

  useEffect(() => {
    if (!signedIn) return;
    const chosen = document.cookie.match(new RegExp(`(?:^|; )${THEME_KEY}=([^;]+)`))?.[1];
    if (hasPending() && isThemeId(chosen)) {
      // Picked while signed out: that pick wins over whatever the account had, and is saved to it.
      pendingSet(false);
      if (chosen !== accountTheme) void saveTheme({ theme: chosen });
      if (theme !== chosen) setTheme(chosen);
    } else if (isThemeId(accountTheme)) {
      // The account wins over whatever this browser had saved.
      if (theme !== accountTheme) setTheme(accountTheme);
      writeThemeCookie(accountTheme);
    } else if (isThemeId(theme)) {
      // First sign-in with no saved theme: copy the browser's choice to the account.
      void saveTheme({ theme });
    }
    // Animations & decorations: if the account has no level yet, keep the one this browser already uses.
    const d = document.cookie.match(/(?:^|; )erosiq-decor=([^;]+)/)?.[1];
    if (!accountDecor && d && ['full', 'calm', 'off'].includes(d)) void saveDecor({ decor: d });
    // Runs when sign-in state or the account's theme changes, not on every pick (the picker saves explicitly).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn, accountTheme, accountDecor]);

  return null;
}
