'use client';

import { RadioGroup } from 'radix-ui';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { saveDecor } from '@/server/actions/theme';
import { DECOR_KEY, isDecor, type Decor } from '@/themes';

// One value drives everything: <html data-decor> (server-rendered from the account or cookie), set here at once without a reload.
const OPTIONS = [
  { code: 'full', label: 'Full' },
  { code: 'calm', label: 'Calm' },
  { code: 'off', label: 'Off' },
] as const;

/** Animations & decorations: Full (everything moves), Calm (only the slowest loop in each scene), Off (still scene). */
export function DecorSetting({ initial }: { initial: Decor }) {
  const [decor, setDecor] = useState<Decor>(initial);
  return (
    <div className="flex max-w-sm flex-col gap-2">
      <p id="decor-label" className="font-semibold">
        Animations &amp; decorations
      </p>
      <RadioGroup.Root
        aria-labelledby="decor-label"
        value={decor}
        onValueChange={(v) => {
          if (!isDecor(v)) return;
          setDecor(v);
          document.documentElement.setAttribute('data-decor', v);
          document.cookie = `${DECOR_KEY}=${v}; path=/; max-age=31536000; samesite=lax`;
          void saveDecor({ decor: v });
        }}
        orientation="horizontal"
        className="grid h-11 grid-cols-3 gap-1 rounded-full bg-tint p-1"
      >
        {OPTIONS.map((o) => (
          <RadioGroup.Item
            key={o.code}
            value={o.code}
            className={cn('rounded-full text-[15px] font-semibold text-muted active:scale-[0.97]', 'data-[state=checked]:bg-(--surface) data-[state=checked]:text-fg data-[state=checked]:shadow-[0_1px_3px_rgba(0,0,0,0.1)]')}
          >
            {o.label}
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
      <p className="text-[13px] text-muted">Motion also stops by itself when your device asks for less of it.</p>
    </div>
  );
}
