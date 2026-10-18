'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { markNotificationsRead } from '@/server/actions/account';

type Update = { id: string; text: string; href: string | null; unread: boolean };

/** In-app notifications (architecture: Notifications): fixed, neutral wording; never a score. */
export function Updates({ items }: { items: Update[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (!items.length) return null;
  const unread = items.filter((i) => i.unread).length;
  return (
    <section aria-labelledby="updates" className="flex flex-col gap-3 rounded-card border border-line bg-surface p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 id="updates" className="text-small font-bold tracking-[0.08em] text-muted uppercase">
          Updates{unread ? ` · ${unread} new` : ''}
        </h2>
        {unread > 0 && (
          <Button
            variant="quiet"
            size="sm"
            disabled={pending}
            onClick={() =>
              start(async () => {
                await markNotificationsRead();
                router.refresh();
              })
            }
          >
            Mark all read
          </Button>
        )}
      </div>
      <ul className="flex flex-col gap-2">
        {items.map((u) => (
          <li key={u.id} className="flex items-start gap-2 text-label">
            <span aria-hidden className={`mt-2 size-2 shrink-0 rounded-full ${u.unread ? 'bg-mark dark:bg-fg' : 'bg-transparent'}`} />
            {u.unread && <span className="sr-only">New: </span>}
            {u.href ? (
              <Link href={u.href} className="underline">
                {u.text}
              </Link>
            ) : (
              <span>{u.text}</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
