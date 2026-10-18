import { describe, expect, it } from 'vitest';
import { LIVE_SCORING } from '@erosiq/content/scoring';
import { ITEMS } from '@erosiq/content/item-bank';
import {
  ASSESSMENT_ITEMS,
  isPartComplete,
  missingForSubmit,
  partQuestionItems,
  partQuestions,
  PARTS,
  rowKeys,
  type Answers,
  type FlowCtx,
} from './flow';

const branches = LIVE_SCORING.branches;
const ctx = (answers: Answers, intention: string | null = 'long-term'): FlowCtx => ({ answers, intention, branches });
const ids = (slug: Parameters<typeof partQuestions>[0], c: FlowCtx) => partQuestions(slug, c).map((i) => i.id);

/** Answers every assessment item with its first option (third for matrix rows, which passes the attention checks). */
function fullAnswers(): Record<string, Answers[string]> {
  const a: Record<string, Answers[string]> = {};
  for (const it of ASSESSMENT_ITEMS) {
    if (it.format === 'MX') for (const r of rowKeys(it)) a[`${it.id}.${r}`] = it.options[2]!.code;
    else if (it.format === 'MS') a[it.id] = [it.options[0]!.code];
    else if (it.format === 'TXT') a[it.id] = { text: 'x' };
    else if (it.format !== 'CONF') a[it.id] = it.options[0]!.code;
  }
  a['15.2.key-facts'] = 'still-accurate';
  return a;
}

describe('assessment structure (D-014)', () => {
  it('asks every non-session item exactly once across the parts and their pages', () => {
    const asked = PARTS.flatMap((p) => partQuestionItems(p.slug).map((i) => i.id));
    const pages = ['14.1', '12.7', '13.1', '16.1', '15.1', '15.2'];
    expect(new Set(asked).size).toBe(asked.length);
    const expected = ITEMS.filter((i) => i.stage !== 'Session' && !['10.4', '10.5', 'D3'].includes(i.id)).map((i) => i.id);
    expect([...asked, ...pages].sort()).toEqual([...expected].sort());
  });

  it('puts Values before Conflict and section 5 inside Conflict', () => {
    expect(PARTS.map((p) => p.slug)).toEqual(['intellectual', 'psychological', 'intimacy', 'values', 'conflict', 'spiritual', 'needs', 'priorities']);
    expect(partQuestionItems('conflict').every((i) => i.section === 5)).toBe(true);
  });

  it('leaves D3 out until its anchors are approved (D-004)', () => {
    expect(ASSESSMENT_ITEMS.map((i) => i.id)).not.toContain('D3');
  });

  it('lists Depth items after the section’s base items', () => {
    const qs = partQuestionItems('intellectual').map((i) => i.stage);
    expect(qs.lastIndexOf('Core')).toBeLessThan(qs.indexOf('Depth'));
  });
});

describe('branches (D-048)', () => {
  it('always asks 9.11 and 10.3', () => {
    expect(ids('values', ctx({}))).toEqual(expect.arrayContaining(['9.11', '10.3']));
  });

  it('shows 11.10 only to people who have or may want children', () => {
    expect(ids('spiritual', ctx({ '9.1': 'no', '9.2': 'definitely-no' }))).not.toContain('11.10');
    expect(ids('spiritual', ctx({ '9.1': 'no', '9.2': 'UNSURE' }))).toContain('11.10');
    expect(ids('spiritual', ctx({ '9.1': 'yes-living-with-me', '9.2': 'definitely-no' }))).toContain('11.10');
  });

  it('hides 10.6 for "No fixed timeline" plus "Exploring something new"', () => {
    expect(ids('values', ctx({ '10.3': 'WILD' }, 'exploring'))).not.toContain('10.6');
    expect(ids('values', ctx({ '10.3': 'WILD' }, 'long-term'))).toContain('10.6');
  });

  it('never asks the session-only branches 10.4 and 10.5 in the assessment', () => {
    expect(ids('values', ctx({}))).not.toContain('10.4');
  });
});

describe('submit rules', () => {
  it('a full set of answers is ready to submit', () => {
    expect(missingForSubmit(ctx(fullAnswers()))).toEqual([]);
  });

  it('optional and hidden items are not required', () => {
    const a = fullAnswers();
    for (const k of Object.keys(a)) if (k.startsWith('4.') || k.startsWith('D') || k === '13.1' || k === '16.1' || k.startsWith('12.7.')) delete a[k];
    a['9.1'] = 'no';
    a['9.2'] = 'definitely-no';
    delete a['11.10'];
    expect(missingForSubmit(ctx(a))).toEqual([]);
  });

  it('needs every row of a required matrix', () => {
    const a = fullAnswers();
    delete a['14.1.7'];
    expect(missingForSubmit(ctx(a))).toEqual([{ part: 'needs', itemId: '14.1', reason: 'unanswered' }]);
  });

  it('asks to confirm non-negotiables and key facts', () => {
    const a = fullAnswers();
    a['12.7.a'] = 'non-negotiable';
    a['15.2.key-facts'] = 'change';
    const reasons = missingForSubmit(ctx(a)).map((m) => m.reason);
    expect(reasons).toEqual(['confirm', 'key-facts']);
  });

  it('marks an all-optional part complete only once something in it is answered', () => {
    expect(isPartComplete('intimacy', ctx({}))).toBe(false);
    expect(isPartComplete('intimacy', ctx({ '4.1': 'agree' }))).toBe(true);
  });
});
