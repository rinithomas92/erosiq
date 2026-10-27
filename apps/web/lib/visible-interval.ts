/**
 * setInterval that stops while the tab is hidden and ticks once when it comes back, so a page left open in a
 * background tab does not keep asking the server (docs/perf). Returns the cleanup.
 */
export function visibleInterval(fn: () => void, everyMs: number): () => void {
  let id: ReturnType<typeof setInterval> | null = null;
  const start = () => {
    if (id == null) id = setInterval(fn, everyMs);
  };
  const stop = () => {
    if (id != null) clearInterval(id);
    id = null;
  };
  const onVisibility = () => {
    if (document.hidden) stop();
    else {
      fn();
      start();
    }
  };
  if (!document.hidden) start();
  document.addEventListener('visibilitychange', onVisibility);
  return () => {
    stop();
    document.removeEventListener('visibilitychange', onVisibility);
  };
}
