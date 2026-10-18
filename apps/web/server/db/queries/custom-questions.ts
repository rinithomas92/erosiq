import 'server-only';
import { randomUUID } from 'node:crypto';
import { and, asc, eq } from 'drizzle-orm';
import { withUser } from '../client';
import { customQuestions } from '../schema';

// The caller's personal custom questions (owner-only under RLS). Wording is versioned: an edit archives the
// active row and inserts version n+1 in the same lineage; the trigger enforces the 5-question cap.

export interface CustomQuestionRow {
  id: string;
  lineageId: string;
  versionNo: number;
  textEnc: string;
  keyVersion: number;
  format: 'yes_no' | 'single_choice' | 'scale' | 'free_text';
  options: unknown;
  acceptable: unknown;
  direction: 'at_least' | 'about' | 'at_most' | null;
  importance: number;
  isLimit: boolean;
}

export type CustomQuestionWrite = Omit<CustomQuestionRow, 'id' | 'lineageId' | 'versionNo'>;

const cols = {
  id: customQuestions.id,
  lineageId: customQuestions.lineageId,
  versionNo: customQuestions.versionNo,
  textEnc: customQuestions.textEnc,
  keyVersion: customQuestions.keyVersion,
  format: customQuestions.format,
  options: customQuestions.options,
  acceptable: customQuestions.acceptable,
  direction: customQuestions.direction,
  importance: customQuestions.importance,
  isLimit: customQuestions.isLimit,
};

export async function listOwnPersonalQuestions(userId: string): Promise<CustomQuestionRow[]> {
  return withUser(userId, (tx) =>
    tx
      .select(cols)
      .from(customQuestions)
      .where(and(eq(customQuestions.ownerId, userId), eq(customQuestions.scope, 'personal'), eq(customQuestions.status, 'active')))
      .orderBy(asc(customQuestions.createdAt)),
  );
}

export class CustomQuestionCapError extends Error {}

function isCap(e: unknown): boolean {
  const err = e as { code?: string; cause?: { code?: string } };
  return (err.code ?? err.cause?.code) === 'EQ004';
}

/** Creates a question, or with `lineageId` replaces the active version of one. Returns its lineage id. */
export async function savePersonalQuestion(userId: string, data: CustomQuestionWrite, lineageId?: string): Promise<string | null> {
  try {
    return await withUser(userId, async (tx) => {
      let versionNo = 1;
      const lineage = lineageId ?? randomUUID();
      if (lineageId) {
        const [cur] = await tx
          .select({ id: customQuestions.id, versionNo: customQuestions.versionNo })
          .from(customQuestions)
          .where(and(eq(customQuestions.lineageId, lineageId), eq(customQuestions.ownerId, userId), eq(customQuestions.status, 'active')))
          .limit(1);
        if (!cur) return null;
        await tx.update(customQuestions).set({ status: 'archived' }).where(eq(customQuestions.id, cur.id));
        versionNo = cur.versionNo + 1;
      }
      await tx.insert(customQuestions).values({ ownerId: userId, scope: 'personal', lineageId: lineage, versionNo, ...data, templateId: null });
      return lineage;
    });
  } catch (e) {
    if (isCap(e)) throw new CustomQuestionCapError();
    throw e;
  }
}

export async function archivePersonalQuestion(userId: string, lineageId: string): Promise<boolean> {
  return withUser(userId, async (tx) => {
    const r = await tx
      .update(customQuestions)
      .set({ status: 'archived' })
      .where(and(eq(customQuestions.lineageId, lineageId), eq(customQuestions.ownerId, userId), eq(customQuestions.status, 'active')))
      .returning({ id: customQuestions.id });
    return r.length > 0;
  });
}
