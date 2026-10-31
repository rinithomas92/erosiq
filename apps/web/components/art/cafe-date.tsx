import { cn } from '@/lib/utils';
import { CAFE_DATE } from './cafe-date-markup';

/**
 * The landing hero art (cafe-date, viewBox 977x760): the couple is one filled path in the theme's ink (currentColor),
 * the lights, steam, hearts and sparkles are strokes on top with accent tints from the theme's --accent. It fades in
 * over 0.6s (no draw-on). In Full the filled bulbs glow, the steam heart floats 3px and the sparkles twinkle; Calm keeps
 * only the bulb glow; Off and reduced motion keep it still (styles/theme-motion.css, keyed on <html data-decor>).
 */
export function CafeDate({ title, className }: { title: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 977 760"
      role="img"
      aria-label={title}
      className={cn('cd-art h-auto w-full text-fg', className)}
      // Static markup from our own generated file (cafe-date-markup.ts); nothing user-supplied.
      dangerouslySetInnerHTML={{ __html: CAFE_DATE }}
    />
  );
}
