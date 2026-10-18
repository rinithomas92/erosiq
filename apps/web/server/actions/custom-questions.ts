'use server';

import { z } from 'zod';
import { CHOICE_FIT, CUSTOM_IMPORTANCE, CUSTOM_LIMITS, SCALE_DIRECTIONS } from '@erosiq/content';
import { getCurrentUser } from '@/server/auth/session';
import { toWrite } from '@/server/assessment/custom';
import { archivePersonalQuestion, CustomQuestionCapError, listOwnPersonalQuestions, savePersonalQuestion } from '@/server/db/queries/custom-questions';

// createCustomQuestion / updateCustomQuestion / archiveCustomQuestion (technical architecture - mvp.md,
// API surface). Caps are enforced here and by the database trigger. Results never carry wording or the
// author's preferred answers.

const enumOf = <T extends readonly { code: string }[]>(xs: T) => z.enum(xs.map((x) => x.code) as [T[number]['code'], ...T[number]['code'][]]);
const text = z.string().trim().min(3, 'Write a question of at least a few words.').max(CUSTOM_LIMITS.textMax);
const scored = { importance: enumOf(CUSTOM_IMPORTANCE), isLimit: z.boolean() };

const draft = z.discriminatedUnion('format', [
  z.object({ format: z.literal('yes_no'), text, acceptable: z.enum(['yes', 'no']), ...scored }).strict(),
  z
    .object({
      format: z.literal('single_choice'),
      text,
      choices: z.array(z.string().trim().min(1).max(CUSTOM_LIMITS.optionMax)).min(CUSTOM_LIMITS.optionsMin).max(CUSTOM_LIMITS.optionsMax),
      fits: z.array(enumOf(CHOICE_FIT)).min(CUSTOM_LIMITS.optionsMin).max(CUSTOM_LIMITS.optionsMax),
      ...scored,
    })
    .strict()
    .refine((d) => d.choices.length === d.fits.length, 'Rate every option.')
    .refine((d) => d.fits.some((f) => f !== 'not'), 'Mark at least one option as ideal or acceptable.'),
  z
    .object({
      format: z.literal('scale'),
      text,
      low: z.string().trim().min(1).max(CUSTOM_LIMITS.scaleLabelMax),
      high: z.string().trim().min(1).max(CUSTOM_LIMITS.scaleLabelMax),
      direction: enumOf(SCALE_DIRECTIONS),
      level: z.number().int().min(1).max(5),
      ...scored,
    })
    .strict(),
  z.object({ format: z.literal('free_text'), text }).strict(),
]);

const saveInput = z.object({ lineageId: z.uuid().optional(), question: draft }).strict();

export type SaveCustomQuestionResult =
  | { ok: true; lineageId: string }
  | { ok: false; reason: 'signed-out' | 'not-found' | 'cap' | 'failed' }
  | { ok: false; reason: 'invalid'; message: string };

export async function saveCustomQuestion(input: z.input<typeof saveInput>): Promise<SaveCustomQuestionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, reason: 'signed-out' };
  const parsed = saveInput.safeParse(input);
  if (!parsed.success) return { ok: false, reason: 'invalid', message: parsed.error.issues[0]?.message ?? 'Check this question.' };
  try {
    if (!parsed.data.lineageId && (await listOwnPersonalQuestions(user.id)).length >= CUSTOM_LIMITS.personal) return { ok: false, reason: 'cap' };
    const lineageId = await savePersonalQuestion(user.id, toWrite(parsed.data.question), parsed.data.lineageId);
    return lineageId ? { ok: true, lineageId } : { ok: false, reason: 'not-found' };
  } catch (e) {
    if (e instanceof CustomQuestionCapError) return { ok: false, reason: 'cap' };
    console.error('saveCustomQuestion failed', { code: (e as { code?: string }).code });
    return { ok: false, reason: 'failed' };
  }
}

export type ArchiveCustomQuestionResult = { ok: boolean };

export async function archiveCustomQuestion(input: { lineageId: string }): Promise<ArchiveCustomQuestionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false };
  const parsed = z.object({ lineageId: z.uuid() }).strict().safeParse(input);
  if (!parsed.success) return { ok: false };
  return { ok: await archivePersonalQuestion(user.id, parsed.data.lineageId) };
}
