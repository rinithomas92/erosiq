'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

// Tabs (Together / Just for you), the chapter rail on desktop, a bottom chapter bar on mobile, progress dots,
// deep links (#chapter-3, #private) and a remembered last-read chapter. Both panels are rendered by the server
// for this reader only; nothing here fetches or reveals anything. localStorage is optional: every read and
// write is wrapped, and the page works without it.

export interface ChapterRef {
  n: number;
  title: string;
}
type Tab = 'together' | 'private';

const KEY = (id: string) => `erosiq.report.${id}.chapter`;

function readStore(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeStore(key: string, v: string) {
  try {
    window.localStorage.setItem(key, v);
  } catch {
    /* private mode or blocked storage: carry on without it */
  }
}

export function ReportShell({
  sessionId,
  chapters,
  together,
  priv,
  labels,
  extras,
}: {
  sessionId: string;
  chapters: ChapterRef[];
  together: ReactNode;
  priv: ReactNode;
  labels: { together: string; private: string; lock: string; chapters: string; togetherNote: string; progress: string; prev: string; next: string };
  extras?: ReactNode;
}) {
  const [tab, setTab] = useState<Tab>('together');
  const [active, setActive] = useState(0);
  const restored = useRef(false);
  const tabsRef = useRef<Record<Tab, HTMLButtonElement | null>>({ together: null, private: null });

  const go = useCallback((n: number) => {
    const el = document.getElementById(`chapter-${n}`);
    if (!el) return;
    el.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    history.replaceState(null, '', `#chapter-${n}`);
  }, []);

  // Deep link or remembered chapter, once, after the first paint.
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    const h = window.location.hash;
    if (h === '#private') {
      // The hash is only readable after hydration; setting it earlier would not match the server HTML.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTab('private');
      return;
    }
    const m = /^#chapter-(\d+)$/.exec(h);
    if (m) {
      requestAnimationFrame(() => document.getElementById(`chapter-${m[1]}`)?.scrollIntoView({ block: 'start' }));
      return;
    }
    const last = Number(readStore(KEY(sessionId)));
    if (Number.isInteger(last) && last > 0 && last < chapters.length) requestAnimationFrame(() => document.getElementById(`chapter-${last}`)?.scrollIntoView({ block: 'start' }));
  }, [sessionId, chapters.length]);

  // Which chapter is on screen.
  useEffect(() => {
    if (tab !== 'together') return;
    const els = chapters.map((c) => document.getElementById(`chapter-${c.n}`)).filter((e): e is HTMLElement => Boolean(e));
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (vis) {
          const n = Number((vis.target as HTMLElement).dataset.chapter);
          setActive(n);
          writeStore(KEY(sessionId), String(n));
        }
      },
      { rootMargin: '-20% 0px -60% 0px' },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [chapters, sessionId, tab]);

  const select = (next: Tab) => {
    setTab(next);
    history.replaceState(null, '', next === 'private' ? '#private' : '#chapter-0');
    window.scrollTo({ top: 0 });
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const next: Tab = tab === 'together' ? 'private' : 'together';
    select(next);
    tabsRef.current[next]?.focus();
  };
  const total = chapters.length;

  return (
    <div className="flex flex-col gap-8">
      <div role="tablist" aria-label="Report" onKeyDown={onKey} className="flex w-full max-w-[28rem] gap-1 rounded-full bg-tint p-1">
        {([
          ['together', labels.together],
          ['private', labels.private],
        ] as const).map(([k, label]) => (
          <button
            key={k}
            ref={(el) => {
              tabsRef.current[k] = el;
            }}
            role="tab"
            id={`tab-${k}`}
            aria-selected={tab === k}
            aria-controls={`panel-${k}`}
            tabIndex={tab === k ? 0 : -1}
            onClick={() => select(k)}
            className={cn('flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full px-4 text-label font-semibold transition-colors', tab === k ? 'bg-action text-on-action' : 'text-fg')}
          >
            {k === 'private' && (
              <svg aria-hidden width="14" height="14" viewBox="0 0 14 14">
                <rect x="2" y="6" width="10" height="7" rx="1.5" fill="currentColor" />
                <path d="M4.5 6V4.5a2.5 2.5 0 015 0V6" fill="none" stroke="currentColor" strokeWidth="1.6" />
              </svg>
            )}
            {label}
          </button>
        ))}
      </div>
      {tab === 'private' && <p className="-mt-4 text-small font-semibold text-muted">{labels.lock}</p>}
      {tab === 'together' && <p className="-mt-4 text-small text-muted">{labels.togetherNote}</p>}
      {extras}

      <div role="tabpanel" id="panel-together" aria-labelledby="tab-together" hidden={tab !== 'together'}>
        <div className="grid gap-10 lg:grid-cols-[14rem_minmax(0,1fr)]">
          <nav aria-label={labels.chapters} className="hidden lg:block">
            <ol className="sticky top-24 flex flex-col gap-1">
              {chapters.map((c) => (
                <li key={c.n}>
                  <a
                    href={`#chapter-${c.n}`}
                    onClick={(e) => {
                      e.preventDefault();
                      go(c.n);
                    }}
                    aria-current={active === c.n ? 'step' : undefined}
                    className={cn('flex gap-2 rounded-control px-3 py-2 text-small', active === c.n ? 'bg-tint font-semibold text-fg' : 'text-muted hover:text-fg')}
                  >
                    <span className="w-4 shrink-0 tabular">{c.n === 0 ? '·' : c.n}</span>
                    <span className="break-words">{c.title}</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          <div className="min-w-0 pb-24 lg:pb-0">{together}</div>
        </div>
        <nav aria-label={labels.chapters} className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden">
          <div className="mx-auto flex max-w-[28rem] items-center justify-between gap-3">
            <button type="button" aria-label={labels.prev} disabled={active <= 0} onClick={() => go(Math.max(0, active - 1))} className="grid size-12 place-items-center rounded-full bg-tint disabled:opacity-40">
              <svg aria-hidden width="16" height="16" viewBox="0 0 16 16"><path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            <div className="flex flex-col items-center gap-1.5">
              <p className="text-small font-semibold">{labels.progress.replace('{n}', String(active)).replace('{total}', String(total - 1))}</p>
              <ol className="flex gap-1.5" aria-hidden>
                {chapters.map((c) => (
                  <li key={c.n} className={cn('size-2 rounded-full', c.n === active ? 'bg-action' : c.n < active ? 'bg-ctl' : 'border border-ctl')} />
                ))}
              </ol>
            </div>
            <button type="button" aria-label={labels.next} disabled={active >= total - 1} onClick={() => go(Math.min(total - 1, active + 1))} className="grid size-12 place-items-center rounded-full bg-tint disabled:opacity-40">
              <svg aria-hidden width="16" height="16" viewBox="0 0 16 16"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          </div>
        </nav>
      </div>
      <div role="tabpanel" id="panel-private" aria-labelledby="tab-private" hidden={tab !== 'private'}>
        {priv}
      </div>
    </div>
  );
}
