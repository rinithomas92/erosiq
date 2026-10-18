'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { saveAnswers } from '@/server/actions/assessment';
import type { AnswerVal, Answers, FlowCtx } from '@/lib/assessment/flow';

// The assessment editor's client state (Branding UX principle 5, "Nothing is lost"): answers change on
// screen at once and are saved in small batches in the background. "Saved" only shows once the server
// has confirmed every change.

export type SaveState = 'saved' | 'saving' | 'error' | 'closed';

interface Editor {
  versionId: string;
  answers: Answers;
  ctx: FlowCtx;
  status: SaveState;
  /** Sets (or with null, clears) one answer and queues it for saving. */
  set: (key: string, value: AnswerVal | null, ms?: number | null) => void;
  /** Resolves once everything queued so far is saved (or saving has failed for good). */
  flush: () => Promise<boolean>;
}

const EditorContext = createContext<Editor | null>(null);

type Wire = { key: string; value: string | string[] | null; text?: string | null; ms?: number | null };

function toWire(key: string, v: AnswerVal | null, ms: number | null | undefined): Wire {
  if (v === null) return { key, value: null, ms: ms ?? null };
  if (typeof v === 'string') return { key, value: v, ms: ms ?? null };
  if (Array.isArray(v)) return { key, value: [...(v as readonly string[])], ms: ms ?? null };
  return { key, value: null, text: (v as { text: string }).text, ms: ms ?? null };
}

const SAVE_EVERY_MS = 450;
const BATCH = 60;

export function EditorProvider({
  versionId,
  initial,
  intention,
  branches,
  children,
}: {
  versionId: string;
  initial: Answers;
  intention: string | null;
  branches: FlowCtx['branches'];
  children: ReactNode;
}) {
  const [answers, setAnswers] = useState<Answers>(initial);
  const [status, setStatus] = useState<SaveState>('saved');
  const pending = useRef(new Map<string, Wire>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inflight = useRef<Promise<boolean> | null>(null);
  const failures = useRef(0);
  const retry = useRef<() => void>(() => {});
  const chain = useRef<Promise<boolean>>(Promise.resolve(true));

  /** One save round: takes everything queued now. */
  const saveOnce = useCallback(async (): Promise<boolean> => {
    if (!pending.current.size) return true;
    setStatus('saving');
    const batch = [...pending.current.values()];
    pending.current.clear();
    for (let i = 0; i < batch.length; i += BATCH) {
      const chunk = batch.slice(i, i + BATCH);
      const r = await saveAnswers({ versionId, answers: chunk }).catch(() => ({ ok: false as const, reason: 'failed' as const }));
      if (!r.ok) {
        if (r.reason === 'closed' || r.reason === 'signed-out') {
          setStatus('closed');
          return false;
        }
        if (r.reason === 'failed') {
          // Put the unsent answers back (newer edits win) and retry with backoff.
          for (const w of batch.slice(i)) if (!pending.current.has(w.key)) pending.current.set(w.key, w);
          failures.current++;
          setStatus('error');
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => {
            timer.current = null;
            retry.current();
          }, Math.min(15_000, 1000 * 2 ** failures.current));
          return false;
        }
        // 'invalid': the server refused these values; drop them rather than retry forever.
      }
    }
    failures.current = 0;
    setStatus(pending.current.size ? 'saving' : 'saved');
    return true;
  }, [versionId]);

  /** Saves run strictly one after another, so a later change can never be overwritten by an earlier one. */
  const send = useCallback((): Promise<boolean> => {
    const next = chain.current.then(saveOnce, saveOnce);
    chain.current = next;
    inflight.current = next;
    void next.finally(() => {
      if (inflight.current === next) inflight.current = null;
    });
    return next;
  }, [saveOnce]);

  useEffect(() => {
    retry.current = () => void send();
  }, [send]);

  /**
   * Throttle, not debounce: a save goes out at most `delay` after the first unsaved change, however fast
   * answers keep coming, so quick keyboard answering can never postpone saving indefinitely.
   */
  const schedule = useCallback(
    (delay: number) => {
      if (timer.current) return;
      timer.current = setTimeout(() => {
        timer.current = null;
        void send();
      }, delay);
    },
    [send],
  );

  const set = useCallback<Editor['set']>(
    (key, value, ms) => {
      setAnswers((prev) => {
        const next = { ...prev };
        if (value === null) delete next[key];
        else next[key] = value;
        // A new non-negotiable needs a fresh 15.2 confirmation (mirrors the server).
        if (key.startsWith('12.7.') && value === 'non-negotiable') delete next['15.2.non-negotiables'];
        return next;
      });
      pending.current.set(key, toWire(key, value, ms));
      setStatus('saving');
      schedule(typeof value === 'object' && value !== null && !Array.isArray(value) ? 1200 : SAVE_EVERY_MS);
    },
    [schedule],
  );

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    return send();
  }, [send]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (pending.current.size || inflight.current) e.preventDefault();
    };
    // Leaving or backgrounding the tab (phones often never fire beforeunload): save what's queued now.
    const hide = () => {
      if (document.visibilityState === 'hidden' && pending.current.size) void retry.current();
    };
    window.addEventListener('beforeunload', warn);
    document.addEventListener('visibilitychange', hide);
    return () => {
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('visibilitychange', hide);
    };
  }, []);

  const value = useMemo<Editor>(
    () => ({ versionId, answers, ctx: { answers, intention, branches }, status, set, flush }),
    [versionId, answers, intention, branches, status, set, flush],
  );
  return <EditorContext.Provider value={value}>{children}</EditorContext.Provider>;
}

export function useEditor(): Editor {
  const e = useContext(EditorContext);
  if (!e) throw new Error('useEditor outside EditorProvider');
  return e;
}

/** For pages that may render without an open draft (intro, complete). */
export function useOptionalEditor(): Editor | null {
  return useContext(EditorContext);
}
