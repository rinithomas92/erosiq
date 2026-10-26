'use client';

import { Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';

/**
 * Sun/moon switch in the header (D-092). Follows the device until the person picks a theme; next-themes
 * remembers the choice and sets the class before first paint, so there is no flash. Both icons render on the
 * server and CSS shows the right one, so nothing changes on hydration.
 */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
      aria-label="Switch between light and dark theme"
      title="Switch between light and dark theme"
      className="grid size-11 shrink-0 place-items-center rounded-full text-fg hover:bg-tint"
    >
      <Moon aria-hidden className="size-5 dark:hidden" strokeWidth={1.9} />
      <Sun aria-hidden className="hidden size-5 dark:block" strokeWidth={1.9} />
    </button>
  );
}
