import { t } from '@erosiq/content';
import { polar, wedge } from '@/components/report/draw/scene';

/**
 * "Building your report": the six-petal flower draws itself, one petal after another, while the reports are
 * made. Decorative (the words next to it say what is happening). The motion stops under reduced motion.
 */
export function BuildingFlower() {
  const petals = [78, 90, 66, 84, 72, 88];
  return (
    <svg aria-hidden viewBox="0 0 220 220" width="160" height="160" className="shrink-0">
      <circle cx="110" cy="110" r="58" fill="none" stroke="var(--line)" strokeWidth="1.5" strokeDasharray="3 5" />
      {petals.map((r, i) => {
        const th = i * 60;
        const [x, y] = polar(110, 110, 4, th);
        return (
          <g key={i} style={{ transformOrigin: `${x}px ${y}px`, animation: `petal-in 700ms var(--ease-out-soft) ${i * 260}ms both` }}>
            <path d={wedge(110, 110, 16, r, th - 25, th - 1)} fill="var(--mark)" />
            <path d={wedge(110, 110, 16, r - 8, th + 1, th + 25)} fill="var(--prog)" />
          </g>
        );
      })}
      <title>{t('BUILDING.TITLE')}</title>
    </svg>
  );
}
