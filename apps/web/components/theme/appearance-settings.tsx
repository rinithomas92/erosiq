import Link from 'next/link';
import { DecorSetting } from './decor-setting';
import { ThemeTile } from './theme-slots';
import { THEMES } from '@/themes';
import type { Decor, ThemeId } from '@/themes';

/** Settings > Appearance: the theme (opens "Choose your vibe") and the Decorations level. PDFs always use Sweetheart. */
export function AppearanceSettings({ theme, decor }: { theme: ThemeId; decor: Decor }) {
  return (
    <div className="flex flex-col gap-6 py-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <span className="w-20 shrink-0 overflow-hidden rounded-panel border border-line">
            <ThemeTile id={theme} />
          </span>
          <span className="flex flex-col gap-1">
          <p className="font-semibold">Theme</p>
          <p className="text-label text-muted">
            {THEMES[theme].name}. {THEMES[theme].mood}
          </p>
          </span>
        </div>
        <Link href="/vibe?next=/settings" className="self-start rounded-button border-2 border-ctl px-4 py-2.5 text-label font-semibold hover:bg-tint">
          Choose your vibe
        </Link>
      </div>
      <DecorSetting initial={decor} />
    </div>
  );
}
