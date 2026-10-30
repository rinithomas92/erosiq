/** Left half of the sign-in split layout: the umbrella illustration (Phase 4) with one line under it. */
export function AuthArt() {
  return (
    <div className="flex flex-col items-center gap-4 text-center lg:order-first">
      <div id="auth-art" className="h-40 w-full max-w-[420px] lg:h-[240px]" />
      <p className="font-display text-[20px]">Your connections are waiting</p>
    </div>
  );
}
