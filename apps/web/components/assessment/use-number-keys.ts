'use client';

import { useEffect, useRef } from 'react';

/**
 * Desktop shortcut: number keys 1..n select an option and Enter continues (assessment direction).
 * Ignored while typing in a field, on a focused button, or when a modifier is held.
 */
export function useNumberKeys({
  count,
  onSelect,
  onEnter,
  enabled = true,
}: {
  count: number;
  onSelect: (index: number) => void;
  onEnter?: (() => void) | undefined;
  enabled?: boolean;
}) {
  const handlers = useRef({ onSelect, onEnter });
  useEffect(() => {
    handlers.current = { onSelect, onEnter };
  });

  useEffect(() => {
    if (!enabled) return;
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
      const n = Number.parseInt(e.key, 10);
      if (n >= 1 && n <= count) {
        e.preventDefault();
        handlers.current.onSelect(n - 1);
      } else if (e.key === 'Enter' && handlers.current.onEnter && !(t instanceof HTMLButtonElement || t instanceof HTMLAnchorElement)) {
        e.preventDefault();
        handlers.current.onEnter();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [count, enabled]);
}
