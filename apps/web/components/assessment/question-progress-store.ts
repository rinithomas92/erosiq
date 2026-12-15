import { useSyncExternalStore } from 'react';

/** Where the person is in the current part. Set by the question screen, read by the slim top bar on phones. */
export interface QuestionPosition {
  current: number;
  total: number;
}

let state: QuestionPosition | null = null;
const subs = new Set<() => void>();

export function setQuestionPosition(next: QuestionPosition | null) {
  if (state?.current === next?.current && state?.total === next?.total) return;
  state = next;
  subs.forEach((f) => f());
}

export function useQuestionPosition(): QuestionPosition | null {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => state,
    () => null,
  );
}
