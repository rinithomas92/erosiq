import { TriangleAlert } from 'lucide-react';
import { DIMENSIONS, type DimensionKey } from '@erosiq/content';
import { BandMeter, bandText, type BandValue } from '@/components/connection/band-meter';

// Illustration for the Landing hero (Branding wireframe 01, "Example · Compatibility Map").
// The wireframe's "—%" is replaced by bands: results are never percentages (docs/decisions.md D-001).
// Clearly labelled as an illustration; no real person's result.
const EXAMPLE: Record<DimensionKey, BandValue> = {
  INT: { lower: 'Strong alignment', upper: 'Strong alignment' },
  PSY: { lower: 'Some alignment', upper: 'Moderate alignment' },
  AFF: { lower: 'Moderate alignment', upper: 'Strong alignment' },
  VAL: { lower: 'Strong alignment', upper: 'Strong alignment' },
  CON: { lower: 'Moderate alignment', upper: 'Moderate alignment' },
  SPI: { lower: 'Moderate alignment', upper: 'Strong alignment' },
};

export function ExampleMap() {
  return (
    <figure
      aria-label="Example Compatibility Map (illustration only)"
      className="flex flex-col gap-5 rounded-card bg-tint p-5 sm:p-7"
    >
      <div className="flex flex-col gap-2">
        <p className="text-small font-bold tracking-[0.08em] text-muted uppercase">Example · Compatibility Map</p>
        <p className="font-display text-h2 leading-tight font-normal sm:text-[34px]">Moderate to Strong alignment</p>
        <p className="text-label text-muted">Balanced · a starting point for a conversation</p>
      </div>

      <ul className="flex flex-col gap-1 rounded-panel border border-line bg-surface p-4 sm:p-5">
        {DIMENSIONS.map((d, i) => (
          <li key={d.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 py-1.5">
            <span className="flex items-center gap-2 text-label font-semibold">
              <span className="tabular text-muted">0{i + 1}</span>
              {d.name}
              {d.key === 'VAL' && (
                <TriangleAlert aria-label="Carries a consideration" className="size-4 shrink-0" strokeWidth={2} />
              )}
            </span>
            <span className="text-small text-muted">{bandText(EXAMPLE[d.key]).replace(' alignment', '')}</span>
            <BandMeter value={EXAMPLE[d.key]} className="col-span-2" delayMs={300 + i * 70} />
          </li>
        ))}
      </ul>

      <p className="flex items-start gap-2 text-label">
        <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
        <span>1 important consideration, kept outside the result so it can&apos;t be averaged away.</span>
      </p>
      <figcaption className="text-small text-muted">Illustration only. Real results appear after you both finish.</figcaption>
    </figure>
  );
}
