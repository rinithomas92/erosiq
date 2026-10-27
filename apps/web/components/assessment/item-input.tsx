'use client';

import { useId } from 'react';
import type { ItemDef } from '@erosiq/content/item-types';
import type { AnswerVal, Answers } from '@/lib/assessment/flow';
import { AgreementScale } from './agreement-scale';
import { AnswerList, AnswerOption } from './answer-option';
import { EndAnchoredScale } from './end-anchored-scale';
import { MultiSelect } from './multi-select';
import { ImportanceControl } from './rated-row';
import { useNumberKeys } from './use-number-keys';

type Set = (key: string, value: AnswerVal | null) => void;

const label = (o: { code: string; label: string | null }) => o.label ?? o.code;

/** One item, rendered by its item-bank format. Options and wording always come from the generated item bank. */
export function ItemInput({ it, answers, onSet, onContinue }: { it: ItemDef; answers: Answers; onSet: Set; onContinue?: () => void }) {
  const v = answers[it.id];
  const str = typeof v === 'string' ? v : undefined;
  switch (it.format) {
    case 'A':
      return <AgreementScale statement={it.text} options={it.options.map((o) => ({ code: o.code, label: label(o) }))} value={str} onChange={(c) => onSet(it.id, c)} onContinue={onContinue} />;
    case 'BP': {
      const base = it.options.filter((o) => !o.special);
      return (
        <EndAnchoredScale
          question={it.text}
          anchors={it.anchors ?? [label(base[0]!), label(base[base.length - 1]!)]}
          points={base.map((o) => o.code)}
          extras={it.options.filter((o) => o.special).map((o) => ({ code: o.code, label: label(o) }))}
          value={str}
          onChange={(c) => onSet(it.id, c)}
          onContinue={onContinue}
        />
      );
    }
    case 'MS':
      return (
        <MultiSelect
          question={it.text}
          options={it.options.map((o) => ({ code: o.code, label: label(o), exclusive: o.exclusive }))}
          value={Array.isArray(v) ? (v as readonly string[]) : []}
          onChange={(next) => onSet(it.id, next.length ? next : null)}
          columns={it.options.length > 8}
        />
      );
    case 'MX':
      return <MatrixInput it={it} answers={answers} onSet={onSet} />;
    default:
      return <ChoiceInput it={it} value={str} onChange={(c) => onSet(it.id, c)} onContinue={onContinue} />;
  }
}

/** Single choice (C, B, L, F, D): stacked rows, never a slider; keys 1–n + Enter. */
function ChoiceInput({ it, value, onChange, onContinue }: { it: ItemDef; value: string | undefined; onChange: (c: string) => void; onContinue?: (() => void) | undefined }) {
  const id = useId();
  const hot = it.options.length <= 9;
  useNumberKeys({ count: it.options.length, enabled: hot, onSelect: (i) => onChange(it.options[i]!.code), onEnter: onContinue });
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h2 id={`${id}-q`} className="font-display text-question heading-weight tracking-[-0.01em] text-fg">
          {it.text}
        </h2>
        <p className="subline text-label text-muted">Choose the one that fits best.</p>
      </div>
      <AnswerList labelledBy={`${id}-q`} value={value} onValueChange={onChange}>
        {it.options.map((o, i) => (
          <AnswerOption key={o.code} value={o.code} hotkey={hot ? i + 1 : undefined}>
            {label(o)}
          </AnswerOption>
        ))}
      </AnswerList>
    </div>
  );
}

/** Matrix (5.12, 6.1, 14.1, 15.1): one rated row per line, each its own radio group; ties allowed. */
export function MatrixInput({ it, answers, onSet, heading = true }: { it: ItemDef; answers: Answers; onSet: Set; heading?: boolean }) {
  const opts = it.options.map((o) => ({ code: o.code, label: label(o) }));
  return (
    <div className="flex flex-col gap-2">
      {heading && (
        <div className="flex flex-col gap-2 pb-2">
          <h2 className="font-display text-question heading-weight tracking-[-0.01em] text-fg">{it.text}</h2>
          <p className="text-label text-muted">Answer each row. Several rows can have the same answer.</p>
        </div>
      )}
      <div>
        {it.rows?.map((r) => {
          const key = `${it.id}.${r.key}`;
          const v = answers[key];
          return <ImportanceControl key={key} rowLabel={r.label} options={opts} value={typeof v === 'string' ? v : undefined} onChange={(c) => onSet(key, c)} />;
        })}
      </div>
    </div>
  );
}
