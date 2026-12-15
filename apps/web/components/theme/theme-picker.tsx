'use client';

import { useRouter } from 'next/navigation';
import { RadioGroup } from 'radix-ui';
import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { DEFAULT_DARK, DEFAULT_LIGHT, THEME_IDS, THEMES, isThemeId, type ThemeId } from '@/themes';
import { ThemeTile } from './theme-slots';
import { useVibe } from './use-vibe';

const LIGHT = THEME_IDS.filter((t) => THEMES[t].mode === 'light');
const DARK = THEME_IDS.filter((t) => THEMES[t].mode === 'dark');

function Group({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="ui-label text-[12px]">{label}</p>
      <div className={className}>{children}</div>
    </div>
  );
}

function Card({ id, wide }: { id: ThemeId; wide?: boolean }) {
  const c = THEMES[id];
  return (
    <RadioGroup.Item
      value={id}
      className={cn(
        'group relative h-full overflow-hidden rounded-card border border-ctl bg-tint text-left',
        'transition-transform duration-150 ease-out hover:-translate-y-0.5 active:scale-[0.98]',
        'focus-visible:outline-2 focus-visible:outline-offset-2',
        'data-[state=checked]:-translate-y-1 data-[state=checked]:border-2 data-[state=checked]:border-accent data-[state=checked]:shadow-[0_0_0_4px_color-mix(in_srgb,var(--accent)_20%,transparent),0_12px_24px_rgba(0,0,0,0.12)]',
        wide ? 'grid grid-cols-2' : 'flex flex-col',
      )}
    >
      <ThemeTile id={id} />
      {/* Solid label strip in the lightest surface: name and mood line never sit over the picture. */}
      <span className={cn('flex flex-1 flex-col gap-1.5 bg-surface px-5 pt-4 pb-5 text-fg', wide ? 'justify-center border-l border-line/40' : 'border-t border-line/40')}>
        <span className="flex items-center justify-between gap-2">
          <span className="font-display text-[21px] font-semibold heading-weight">{c.name}</span>
          <span aria-hidden className="hidden size-6 place-items-center rounded-full bg-accent text-on-action group-data-[state=checked]:grid">
            <Check className="size-3.5" strokeWidth={3} />
          </span>
          <RadioGroup.Indicator className="sr-only">Selected</RadioGroup.Indicator>
        </span>
        <span className="text-[14px] text-muted">{c.mood}</span>
      </span>
    </RadioGroup.Item>
  );
}

/**
 * "Choose your vibe": one panel, the heading inside it, cards grouped Light (5 across) and After dark (2 wide), over the
 * chosen theme's scene, which changes live as cards are tapped. The browser saves each tap at once; Continue also saves
 * to the account when signed in. On a first visit it preselects Sweetheart on light devices and Moonlit on dark ones.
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
    <div className="flex flex-col gap-6">
      <header className="flex flex-col items-center gap-3 pt-6 text-center sm:pt-10">
        <p className="ui-label">Welcome to ErosIQ · a private compatibility check for two</p>
        <h1 className="font-display text-h1 heading-weight">Choose your vibe</h1>
        <p className="max-w-[560px] text-[18px] leading-normal text-muted">Pick the look that feels like you. It only changes colours and scenes, never your questions or results.</p>
        <p className="text-[14px] text-muted">Tap a vibe to preview it.</p>
      </header>

      <RadioGroup.Root aria-label="Choose your vibe" value={id} onValueChange={(v) => isThemeId(v) && void choose(v, signedIn)} className="flex flex-col gap-6">
        <Group label="Light" className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {LIGHT.map((t) => (
            <Card key={t} id={t} />
          ))}
        </Group>
        <hr className="border-line/40" />
        <Group label="After dark" className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {DARK.map((t) => (
            <Card key={t} id={t} wide />
          ))}
        </Group>
      </RadioGroup.Root>

      {/* Sticky to the viewport bottom whenever the panel's own bottom is off-screen. */}
      <div className="sticky bottom-0 -mx-4 flex flex-col items-center gap-3 bg-linear-to-t from-(--surface) via-(--surface) to-transparent px-4 pt-6 pb-[calc(1rem+var(--sab))] sm:-mx-6">
        <Button
          disabled={busy}
          className="h-14 w-full max-w-[420px] text-[18px] sm:min-w-[320px] sm:w-auto"
          onClick={async () => {
            setBusy(true);
            await choose(id, signedIn);
            router.push(next);
          }}
        >
          Continue with {THEMES[id].name}
        </Button>
        <p className="text-center text-[14px] text-muted">Change it anytime from the palette icon. Your partner picks their own.</p>
      </div>
    </div>
  );
}
