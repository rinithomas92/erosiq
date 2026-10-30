'use client';

import { useRouter } from 'next/navigation';
import { RadioGroup } from 'radix-ui';
import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { DEFAULT_DARK, DEFAULT_LIGHT, THEME_IDS, THEMES, isThemeId } from '@/themes';
import { ThemeIcon } from './icons';
import { ThemeTile } from './theme-slots';
import { useVibe } from './use-vibe';

/** Romance meter: 1 to 3 hearts out of 3. The hearts are decoration, so the meter also says it in words. */
function RomanceMeter({ level }: { level: number }) {
  return (
    <span role="img" aria-label={`Romance ${level} of 3`} className="flex items-center gap-0.5 text-accent">
      {[1, 2, 3].map((n) => (
        <ThemeIcon key={n} name="heart" filled={n <= level} className="size-4" />
      ))}
    </span>
  );
}

/**
 * "Choose your vibe": seven tiles (a row of 4 and a centred row of 3) over the chosen theme's scene, which changes
 * live as tiles are tapped. The browser saves each tap at once; Continue also saves to the account when signed in.
 * On a first visit it preselects Sweetheart on light devices and Moonlit on dark ones, never Velvet Rose.
 */
export function ThemePicker({ signedIn, hasChoice, next }: { signedIn: boolean; hasChoice: boolean; next: string }) {
  const router = useRouter();
  const { id, choose, preview } = useVibe();
  const [busy, setBusy] = useState(false);
  const preselected = useRef(false);

  useEffect(() => {
    if (hasChoice || preselected.current) return;
    preselected.current = true;
    // A preview only: the choice is saved when a tile is tapped or Continue is pressed.
    preview(window.matchMedia('(prefers-color-scheme: dark)').matches ? DEFAULT_DARK : DEFAULT_LIGHT);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex flex-col items-center gap-8">
      <RadioGroup.Root
        aria-label="Choose your vibe"
        value={id}
        onValueChange={(v) => isThemeId(v) && void choose(v, signedIn)}
        className="flex flex-wrap justify-center gap-4"
      >
        {THEME_IDS.map((t) => {
          const c = THEMES[t];
          return (
            <RadioGroup.Item
              key={t}
              value={t}
              className={cn(
                'group relative flex w-[calc(50%-8px)] flex-col overflow-hidden rounded-card border border-ctl bg-tint text-left lg:w-[calc(25%-12px)]',
                'transition-transform duration-200 ease-out-soft hover:-translate-y-0.5 active:scale-[0.99]',
                'data-[state=checked]:border-[3px] data-[state=checked]:border-sel-border',
              )}
            >
              <ThemeTile id={t} />
              {/* Solid label strip: name and mood line never sit over the picture. */}
              <span className="flex flex-col gap-1 border-t border-line bg-tint px-3 py-3 text-fg">
                <span className="flex items-center justify-between gap-2">
                  <span className="font-display text-lead font-semibold heading-weight">{c.name}</span>
                  <span className="text-small text-muted">{c.mode === 'dark' ? 'Dark' : 'Light'}</span>
                </span>
                <span className="text-small text-muted">{c.mood}</span>
                <RomanceMeter level={c.romance} />
              </span>
              <RadioGroup.Indicator className="absolute top-2 right-2 grid size-7 place-items-center rounded-full border-2 border-sel-border bg-sel text-on-sel animate-pop">
                <Check aria-hidden className="size-4" strokeWidth={3} />
                <span className="sr-only">Selected</span>
              </RadioGroup.Indicator>
            </RadioGroup.Item>
          );
        })}
      </RadioGroup.Root>
      <Button
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await choose(id, signedIn);
          router.push(next);
        }}
      >
        Continue with {THEMES[id].name}
      </Button>
    </div>
  );
}
