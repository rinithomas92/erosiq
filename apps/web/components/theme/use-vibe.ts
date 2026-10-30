'use client';

import { useTheme } from 'next-themes';
import { useCallback, useContext, useSyncExternalStore } from 'react';
import { saveTheme } from '@/server/actions/theme';
import { isThemeId, THEMES, type ThemeConfig, type ThemeId } from '@/themes';
import { InitialThemeContext, markPendingTheme, writeThemeCookie } from './theme-provider';

/** The active theme and a way to change it: browser first (instant), the account when `persist` is set. */
const noop = () => () => {};

export function useVibe(): { id: ThemeId; config: ThemeConfig; choose: (id: ThemeId, persist?: boolean) => Promise<void>; preview: (id: ThemeId) => void } {
  const { theme, setTheme } = useTheme();
  const initial = useContext(InitialThemeContext);
  // The browser's saved choice is only known after hydration; until then show what the server painted.
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const id: ThemeId = mounted && isThemeId(theme) ? theme : initial;
  const choose = useCallback(
    async (next: ThemeId, persist = false) => {
      setTheme(next);
      writeThemeCookie(next);
      if (persist) await saveTheme({ theme: next });
      else markPendingTheme();
    },
    [setTheme],
  );
  // Shows a theme without saving it (the first-visit preselection).
  const preview = useCallback((next: ThemeId) => setTheme(next), [setTheme]);
  return { id, config: THEMES[id], choose, preview };
}
