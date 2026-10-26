'use client';

import { useTheme } from 'next-themes';
import { useSyncExternalStore } from 'react';
import { Segmented } from '@/components/assessment/segmented';

const OPTIONS = [
  { code: 'system', label: 'System' },
  { code: 'light', label: 'Light' },
  { code: 'dark', label: 'Dark' },
] as const;

const noop = () => () => {};

/** System / Light / Dark switch for Settings (Branding: Dark mode). Defaults to the device setting. */
export function ThemeSwitch() {
  const { theme, setTheme } = useTheme();
  // The stored theme is only known on the client; render the control unselected until hydrated.
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  return (
    <div className="flex max-w-sm flex-col gap-2">
      <p id="theme-label" className="font-semibold">
        Appearance
      </p>
      <Segmented label="Appearance" options={OPTIONS} value={mounted ? theme : undefined} onChange={setTheme} />
      <p className="text-small text-muted">The sun/moon button in the header switches too. PDF downloads use the light theme.</p>
    </div>
  );
}
