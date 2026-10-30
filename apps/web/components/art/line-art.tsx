import { cn } from '@/lib/utils';
import { ART, type ArtName } from './art-markup';

/**
 * One piece of the v3 line-art set, inline. Ink is the theme's text colour (currentColor); accent fills use the
 * theme's --accent. `title` is the accessible name (never shown as a caption); without it the art is decorative.
 * `draw` plays the 1.2s draw-on once (CSS only; off under reduced motion, Calm and Off).
 */
export function LineArt({ name, size = 240, title, draw = false, className }: { name: ArtName; size?: number; title?: string; draw?: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 320 240"
      width={size}
      height={(size * 240) / 320}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className={cn('line-art max-w-full text-fg', draw && 'art-draw', className)}
      // Static markup from our own generated file (art-markup.ts); nothing user-supplied.
      dangerouslySetInnerHTML={{ __html: ART[name] }}
    />
  );
}

type Props = Omit<Parameters<typeof LineArt>[0], 'name'>;
const piece = (name: ArtName) => {
  const C = (p: Props) => <LineArt name={name} {...p} />;
  C.displayName = name;
  return C;
};

export const CafeChat = piece('cafe-chat');
export const Umbrella = piece('umbrella');
export const Envelope = piece('envelope');
export const RabbitHole = piece('rabbit-hole');
export const Scales = piece('scales');
export const Journal = piece('journal');
export const TwoCups = piece('two-cups');
export const Bouquet = piece('bouquet');
export const WineGlasses = piece('wine-glasses');
export const Candles = piece('candles');
export const LoveLetters = piece('love-letters');
export const Polaroids = piece('polaroids');
export const Gramophone = piece('gramophone');
export const HeartLock = piece('heart-lock');
export const RingBox = piece('ring-box');
export const HeartBalloon = piece('heart-balloon');
export const Bicycle = piece('bicycle');
export const LatteCups = piece('latte-cups');
export const MessageBottle = piece('message-bottle');
