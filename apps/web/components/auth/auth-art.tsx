import { Umbrella } from '@/components/art/line-art';

/** Left half of the sign-in split layout: the umbrella illustration (Phase 4) with one line under it. */
export function AuthArt() {
  return (
    <div className="flex flex-col items-center gap-4 text-center lg:order-first">
      <Umbrella title="Two people sharing an umbrella" size={360} draw className="h-auto w-full max-w-[360px] max-lg:max-w-[213px]" />
      <p className="font-display text-[20px]">Your connections are waiting</p>
    </div>
  );
}
