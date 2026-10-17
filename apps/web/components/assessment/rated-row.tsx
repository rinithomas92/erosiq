'use client';

import { Segmented } from './segmented';

type Opt = { code: string; label: string };

/** Importance (Branding: "Importance"): five-step segmented control; ties allowed across rows. */
export function ImportanceControl(props: { rowLabel: string; options: readonly Opt[]; value: string | undefined; onChange: (code: string) => void }) {
  return <RatedRow {...props} />;
}

/**
 * Boundary severity (Branding: "Boundaries"; item 12.7). Four levels as words; only the last is a hard
 * boundary. Labels come from the item bank, not the wireframe (docs/decisions.md D-005).
 */
export function BoundaryLevels(props: { rowLabel: string; options: readonly Opt[]; value: string | undefined; onChange: (code: string) => void }) {
  // The item bank's level labels are longer than wireframe 14's, so the control sits under the row
  // label at full width instead of beside it (docs/decisions.md D-005).
  return <RatedRow {...props} />;
}

function RatedRow({
  rowLabel,
  options,
  value,
  onChange,
}: {
  rowLabel: string;
  options: readonly Opt[];
  value: string | undefined;
  onChange: (code: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-line py-4 last:border-0">
      <p className="font-semibold text-fg">{rowLabel}</p>
      <Segmented label={rowLabel} options={options} value={value} onChange={onChange} />
    </div>
  );
}
