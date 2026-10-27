'use client';

import { useRouter } from 'next/navigation';
import { useId, useState, useTransition } from 'react';
import { Plus, X } from 'lucide-react';
import { CHOICE_FIT, CUSTOM_DISCLOSURE, CUSTOM_FORMATS, CUSTOM_IMPORTANCE, CUSTOM_LIMITS, SCALE_DIRECTIONS, type CustomFormat } from '@erosiq/content';
import { Button } from '@/components/ui/button';
import { archiveCustomQuestion, saveCustomQuestion } from '@/server/actions/custom-questions';
import type { CustomQuestionDraft, CustomQuestionView, ImportanceCode } from '@/server/assessment/custom';
import { Segmented } from './segmented';

const field = 'min-h-12 w-full rounded-control border border-ctl bg-surface px-4 py-2.5 text-base text-fg';
const POINTS = ['1', '2', '3', '4', '5'].map((c) => ({ code: c, label: c }));

function summary(q: CustomQuestionView): string {
  const fmt = CUSTOM_FORMATS.find((f) => f.code === q.format)!.label;
  if (q.format === 'free_text') return fmt;
  const imp = CUSTOM_IMPORTANCE.find((x) => x.code === q.importance)?.label ?? '';
  const hope =
    q.format === 'yes_no'
      ? `Hoping for “${q.acceptable === 'yes' ? 'Yes' : 'No'}”`
      : q.format === 'scale'
        ? `Hoping for ${SCALE_DIRECTIONS.find((d) => d.code === q.direction)!.label.toLowerCase()} ${q.level} of 5`
        : `${q.fits.filter((f) => f !== 'not').length} of ${q.choices.length} options work for you`;
  return [fmt, hope, imp, q.isLimit ? 'A limit' : null].filter(Boolean).join(' · ');
}

/** Personal custom questions (up to 5), shown on the Needs page. */
export function CustomQuestionsCard({ initial }: { initial: CustomQuestionView[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<CustomQuestionView | 'new' | null>(null);
  const [pending, start] = useTransition();
  const full = initial.length >= CUSTOM_LIMITS.personal;

  return (
    <section aria-labelledby="custom" className="flex flex-col gap-4 rounded-card border border-line bg-surface p-5 sm:p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="custom" className="font-display text-title font-medium">
          Your own questions (optional)
        </h2>
        <span className="text-label text-muted tabular">
          {initial.length} of {CUSTOM_LIMITS.personal}
        </span>
      </div>
      <p className="text-label text-muted">{CUSTOM_DISCLOSURE}</p>
      {initial.length > 0 && (
        <ul className="flex flex-col divide-y divide-line">
          {initial.map((q) => (
            <li key={q.lineageId} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{q.text}</p>
                <p className="text-small text-muted">{summary(q)}</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => setEditing(q)} disabled={pending}>
                  Edit<span className="sr-only">: {q.text}</span>
                </Button>
                <Button
                  size="sm"
                  variant="quiet"
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      await archiveCustomQuestion({ lineageId: q.lineageId });
                      router.refresh();
                    })
                  }
                >
                  Remove<span className="sr-only">: {q.text}</span>
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing ? (
        <QuestionForm
          key={editing === 'new' ? 'new' : editing.lineageId}
          initial={editing === 'new' ? null : editing}
          onDone={() => {
            setEditing(null);
            router.refresh();
          }}
          onCancel={() => setEditing(null)}
        />
      ) : (
        !full && (
          <Button variant="secondary" className="self-start" onClick={() => setEditing('new')}>
            <Plus aria-hidden /> Add a question
          </Button>
        )
      )}
    </section>
  );
}

function QuestionForm({ initial, onDone, onCancel }: { initial: CustomQuestionView | null; onDone: () => void; onCancel: () => void }) {
  const id = useId();
  const [format, setFormat] = useState<CustomFormat>(initial?.format ?? 'yes_no');
  const [text, setText] = useState(initial?.text ?? '');
  const [yes, setYes] = useState<'yes' | 'no'>(initial?.format === 'yes_no' ? initial.acceptable : 'yes');
  const [choices, setChoices] = useState<string[]>(initial?.format === 'single_choice' ? initial.choices : ['', '']);
  const [fits, setFits] = useState<string[]>(initial?.format === 'single_choice' ? initial.fits : ['ideal', 'not']);
  const [low, setLow] = useState(initial?.format === 'scale' ? initial.low : '');
  const [high, setHigh] = useState(initial?.format === 'scale' ? initial.high : '');
  const [direction, setDirection] = useState<string>(initial?.format === 'scale' ? initial.direction : 'at_least');
  const [level, setLevel] = useState(initial?.format === 'scale' ? initial.level : 4);
  const [importance, setImportance] = useState<ImportanceCode>(initial && initial.format !== 'free_text' ? initial.importance : 'important');
  const [isLimit, setIsLimit] = useState(initial && initial.format !== 'free_text' ? initial.isLimit : false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function build(): CustomQuestionDraft {
    const s = { importance, isLimit };
    if (format === 'yes_no') return { format, text, acceptable: yes, ...s };
    if (format === 'single_choice') return { format, text, choices, fits: fits as ('ideal' | 'acceptable' | 'not')[], ...s };
    if (format === 'scale') return { format, text, low, high, direction: direction as 'at_least' | 'about' | 'at_most', level, ...s };
    return { format, text };
  }

  function save() {
    setError(null);
    start(async () => {
      const r = await saveCustomQuestion({ ...(initial ? { lineageId: initial.lineageId } : {}), question: build() });
      if (r.ok) return onDone();
      setError(
        r.reason === 'invalid' ? r.message : r.reason === 'cap' ? `You can have up to ${CUSTOM_LIMITS.personal} questions.` : 'That didn’t save. Try again.',
      );
    });
  }

  return (
    <div className="flex flex-col gap-5 rounded-panel border border-ctl p-4 sm:p-5">
      <label className="flex flex-col gap-2 font-semibold" htmlFor={`${id}-text`}>
        Your question
        <input id={`${id}-text`} value={text} maxLength={CUSTOM_LIMITS.textMax} onChange={(e) => setText(e.target.value)} className={field} placeholder="Do you want to live abroad one day?" />
      </label>
      <div className="flex flex-col gap-2">
        <p className="font-semibold">How should they answer?</p>
        <Segmented label="Answer format" options={CUSTOM_FORMATS} value={format} onChange={(c) => setFormat(c as CustomFormat)} />
      </div>

      {format === 'yes_no' && (
        <div className="flex flex-col gap-2">
          <p className="font-semibold">The answer you hope for</p>
          <Segmented label="The answer you hope for" options={[{ code: 'yes', label: 'Yes' }, { code: 'no', label: 'No' }]} value={yes} onChange={(c) => setYes(c as 'yes' | 'no')} />
        </div>
      )}

      {format === 'single_choice' && (
        <fieldset className="flex flex-col gap-3">
          <legend className="pb-2 font-semibold">Options, and how each one works for you</legend>
          {choices.map((c, i) => (
            <div key={i} className="flex flex-col gap-2 rounded-control border border-line p-3">
              <div className="flex gap-2">
                <input
                  aria-label={`Option ${i + 1}`}
                  value={c}
                  maxLength={CUSTOM_LIMITS.optionMax}
                  onChange={(e) => setChoices(choices.map((x, j) => (j === i ? e.target.value : x)))}
                  className={field}
                />
                {choices.length > CUSTOM_LIMITS.optionsMin && (
                  <Button
                    variant="quiet"
                    size="sm"
                    aria-label={`Remove option ${i + 1}`}
                    onClick={() => {
                      setChoices(choices.filter((_, j) => j !== i));
                      setFits(fits.filter((_, j) => j !== i));
                    }}
                  >
                    <X aria-hidden />
                  </Button>
                )}
              </div>
              <Segmented label={`How option ${i + 1} works for you`} options={CHOICE_FIT} value={fits[i]} onChange={(f) => setFits(fits.map((x, j) => (j === i ? f : x)))} />
            </div>
          ))}
          {choices.length < CUSTOM_LIMITS.optionsMax && (
            <Button
              variant="quiet"
              size="sm"
              className="self-start"
              onClick={() => {
                setChoices([...choices, '']);
                setFits([...fits, 'not']);
              }}
            >
              <Plus aria-hidden /> Add an option
            </Button>
          )}
        </fieldset>
      )}

      {format === 'scale' && (
        <div className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-2 font-semibold">
              Label for 1
              <input value={low} maxLength={CUSTOM_LIMITS.scaleLabelMax} onChange={(e) => setLow(e.target.value)} className={field} placeholder="Not at all" />
            </label>
            <label className="flex flex-col gap-2 font-semibold">
              Label for 5
              <input value={high} maxLength={CUSTOM_LIMITS.scaleLabelMax} onChange={(e) => setHigh(e.target.value)} className={field} placeholder="Very much" />
            </label>
          </div>
          <p className="font-semibold">The answer you hope for</p>
          <Segmented label="Direction" options={SCALE_DIRECTIONS} value={direction} onChange={setDirection} />
          <Segmented label="Level" options={POINTS} value={String(level)} onChange={(c) => setLevel(Number(c))} />
        </div>
      )}

      {format !== 'free_text' ? (
        <>
          <div className="flex flex-col gap-2">
            <p className="font-semibold">How important is this to you?</p>
            <Segmented label="Importance" options={CUSTOM_IMPORTANCE} value={importance} onChange={(c) => setImportance(c as ImportanceCode)} />
          </div>
          <label className="flex items-start gap-3">
            <input type="checkbox" checked={isLimit} onChange={(e) => setIsLimit(e.target.checked)} className="mt-1 size-5 accent-[var(--selected-border)]" />
            <span>
              <span className="font-semibold">This is a limit for me</span>
              <span className="block text-small text-muted">If the answer doesn’t work for you, your results note it as something to talk about.</span>
            </span>
          </label>
        </>
      ) : (
        <p className="text-label text-muted">Answers in their own words are never scored.</p>
      )}

      {error && (
        <p role="alert" className="text-label font-semibold text-err">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {/* Secondary: the page's one primary button is "Save and continue". */}
        <Button variant="secondary" onClick={save} disabled={pending}>
          {pending ? 'Saving…' : 'Save question'}
        </Button>
        <Button variant="quiet" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
