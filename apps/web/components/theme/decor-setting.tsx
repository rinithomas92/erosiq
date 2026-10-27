'use client';

import { useState } from 'react';
import { Segmented } from '@/components/assessment/segmented';
import { DECOR_KEY, isDecor, type Decor } from '@/themes';

const OPTIONS = [
  { code: 'full', label: 'Full' },
  { code: 'subtle', label: 'Subtle' },
  { code: 'off', label: 'Off' },
] as const;

/** Decorations: Full (everything moves), Subtle (no ambient motion; moments play as one fade), Off (no art, colours only). */
export function DecorSetting({ initial }: { initial: Decor }) {
  const [decor, setDecor] = useState<Decor>(initial);
  return (
    <div className="flex max-w-sm flex-col gap-2">
      <p id="decor-label" className="font-semibold">
        Decorations
      </p>
      <Segmented
        label="Decorations"
        options={OPTIONS}
        value={decor}
        onChange={(v) => {
          if (!isDecor(v)) return;
          setDecor(v);
          document.documentElement.setAttribute('data-decor', v);
          document.cookie = `${DECOR_KEY}=${v}; path=/; max-age=31536000; samesite=lax`;
        }}
      />
      <p className="text-small text-muted">Motion also stops by itself when your device asks for less of it.</p>
    </div>
  );
}
