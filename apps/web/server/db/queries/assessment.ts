import 'server-only';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { withUser, type Tx } from '../client';
import { assessments, assessmentVersions, boundaryDeclarations, consents, priorityProfiles, responses } from '../schema';

// The caller's own assessment (technical architecture - mvp.md: assessments, assessment_versions,
// responses, priority_profiles, boundary_declarations). Everything runs as erosiq_app under RLS, so a
// query can only ever touch the caller's rows; the version triggers refuse writes to a submitted version.

export type SpecialCode = 'NSP' | 'WILD' | 'UNSURE' | 'PNS';
export type Severity = 'DOESNT_MATTER' | 'PREFER' | 'VERY_IMPORTANT' | 'NON_NEGOTIABLE';

export interface ResponseRow {
  itemId: string;
  rowKey: string;
  value: string | string[] | null;
  code: SpecialCode | null;
  valueEnc: string | null;
  keyVersion: number | null;
  responseMs: number | null;
}

export interface VersionInfo {
  id: string;
  versionNo: number;
  status: 'IN_PROGRESS' | 'SUBMITTED';
  questionnaireVersionId: string;
  submittedAt: Date | null;
  createdAt: Date;
}

export interface OwnAssessment {
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
  currentVersionId: string | null;
  versions: VersionInfo[];
}

export interface VersionContents {
  responses: ResponseRow[];
  priorities: Record<string, string>;
  boundaries: { rowKey: string; severity: Severity; confirmation: 'FIRM' | 'REVIEW_FIRST' | null }[];
}

async function ownAssessment(tx: Tx, userId: string): Promise<OwnAssessment> {
  const [a] = await tx.select().from(assessments).where(eq(assessments.userId, userId)).limit(1);
  if (!a) return { status: 'NOT_STARTED', currentVersionId: null, versions: [] };
  const versions = await tx
    .select({
      id: assessmentVersions.id,
      versionNo: assessmentVersions.versionNo,
      status: assessmentVersions.status,
      questionnaireVersionId: assessmentVersions.questionnaireVersionId,
      submittedAt: assessmentVersions.submittedAt,
      createdAt: assessmentVersions.createdAt,
    })
    .from(assessmentVersions)
    .where(eq(assessmentVersions.assessmentId, a.id))
    .orderBy(desc(assessmentVersions.versionNo));
  return { status: a.status, currentVersionId: a.currentVersionId, versions };
}

async function contents(tx: Tx, versionId: string): Promise<VersionContents> {
  const rows = await tx
    .select({
      itemId: responses.itemId,
      rowKey: responses.rowKey,
      value: responses.value,
      code: responses.code,
      valueEnc: responses.valueEnc,
      keyVersion: responses.keyVersion,
      responseMs: responses.responseMs,
    })
    .from(responses)
    .where(eq(responses.assessmentVersionId, versionId));
  const [pp] = await tx.select({ ratings: priorityProfiles.ratings }).from(priorityProfiles).where(eq(priorityProfiles.assessmentVersionId, versionId)).limit(1);
  const bd = await tx
    .select({ rowKey: boundaryDeclarations.rowKey, severity: boundaryDeclarations.severity, confirmation: boundaryDeclarations.confirmation })
    .from(boundaryDeclarations)
    .where(eq(boundaryDeclarations.assessmentVersionId, versionId));
  return {
    responses: rows.map((r) => ({ ...r, value: (r.value ?? null) as ResponseRow['value'] })),
    priorities: (pp?.ratings ?? {}) as Record<string, string>,
    boundaries: bd,
  };
}

/** The caller's assessment, its versions, and the contents of one version (the draft if any, else the current one). */
export async function getOwnAssessment(userId: string): Promise<{ assessment: OwnAssessment; open: VersionInfo | null; contents: VersionContents | null }> {
  return withUser(userId, async (tx) => {
    const assessment = await ownAssessment(tx, userId);
    const open = assessment.versions.find((v) => v.status === 'IN_PROGRESS') ?? assessment.versions.find((v) => v.id === assessment.currentVersionId) ?? null;
    return { assessment, open, contents: open ? await contents(tx, open.id) : null };
  });
}

/**
 * Returns the caller's in-progress version, creating it if needed. A new version after a submitted one
 * starts as a copy of it ("editing creates a new version"), so nothing has to be answered twice. Records
 * the assessment-notice consent the first time (architecture: DPDP "a clear notice before the assessment").
 */
export async function openDraft(userId: string, questionnaireVersionId: string, noticeVersion: string): Promise<{ id: string; versionNo: number; created: boolean }> {
  return withUser(userId, async (tx) => {
    await tx.insert(assessments).values({ userId }).onConflictDoNothing({ target: assessments.userId });
    const [a] = await tx.select().from(assessments).where(eq(assessments.userId, userId)).limit(1);
    if (!a) throw new Error('assessment row missing');
    const [draft] = await tx
      .select({ id: assessmentVersions.id, versionNo: assessmentVersions.versionNo })
      .from(assessmentVersions)
      .where(and(eq(assessmentVersions.assessmentId, a.id), eq(assessmentVersions.status, 'IN_PROGRESS')))
      .limit(1);
    if (draft) return { ...draft, created: false };

    const [{ next } = { next: 1 }] = await tx
      .select({ next: sql<number>`coalesce(max(${assessmentVersions.versionNo}), 0) + 1` })
      .from(assessmentVersions)
      .where(eq(assessmentVersions.assessmentId, a.id));
    const [v] = await tx
      .insert(assessmentVersions)
      .values({ assessmentId: a.id, userId, versionNo: Number(next), questionnaireVersionId })
      .returning({ id: assessmentVersions.id, versionNo: assessmentVersions.versionNo });
    if (!v) throw new Error('could not create assessment version');

    if (a.currentVersionId) {
      const from = a.currentVersionId;
      await tx.execute(sql`
        insert into responses (assessment_version_id, user_id, item_id, row_key, value, code, value_enc, key_version, response_ms, answered_at)
        select ${v.id}, user_id, item_id, row_key, value, code, value_enc, key_version, response_ms, answered_at
        from responses where assessment_version_id = ${from}`);
      await tx.execute(sql`
        insert into priority_profiles (assessment_version_id, user_id, ratings)
        select ${v.id}, user_id, ratings from priority_profiles where assessment_version_id = ${from}`);
      // Confirmation is asked again for the new version (15.2), so it is not copied.
      await tx.execute(sql`
        insert into boundary_declarations (assessment_version_id, user_id, row_key, severity)
        select ${v.id}, user_id, row_key, severity from boundary_declarations where assessment_version_id = ${from}`);
    } else {
      await tx.insert(consents).values({ userId, kind: 'assessment_notice', documentVersion: noticeVersion, granted: true });
    }
    if (a.status === 'NOT_STARTED') await tx.update(assessments).set({ status: 'IN_PROGRESS', updatedAt: new Date() }).where(eq(assessments.id, a.id));
    return { ...v, created: true };
  });
}

export interface DraftWrite {
  upserts: ResponseRow[];
  deletes: { itemId: string; rowKey: string }[];
  /** 15.1 rows to set (code) or clear (null). */
  priorities: Record<string, string | null>;
  /** 12.7 rows to set or clear. */
  boundaries: Record<string, Severity | null>;
}

/** Applies one autosave batch to the caller's draft. Fails (trigger EQ001) if the version was submitted. */
export async function writeDraft(userId: string, versionId: string, w: DraftWrite): Promise<void> {
  await withUser(userId, async (tx) => {
    const [v] = await tx
      .select({ status: assessmentVersions.status })
      .from(assessmentVersions)
      .where(eq(assessmentVersions.id, versionId))
      .limit(1);
    if (!v || v.status !== 'IN_PROGRESS') throw new DraftClosedError();
    for (const r of w.upserts) {
      await tx
        .insert(responses)
        .values({ assessmentVersionId: versionId, userId, ...r })
        .onConflictDoUpdate({
          target: [responses.assessmentVersionId, responses.itemId, responses.rowKey],
          set: { value: r.value, code: r.code, valueEnc: r.valueEnc, keyVersion: r.keyVersion, responseMs: r.responseMs, answeredAt: new Date() },
        });
    }
    for (const d of w.deletes) {
      await tx
        .delete(responses)
        .where(and(eq(responses.assessmentVersionId, versionId), eq(responses.itemId, d.itemId), eq(responses.rowKey, d.rowKey)));
    }
    const pr = Object.entries(w.priorities);
    if (pr.length) {
      const set = Object.fromEntries(pr.filter(([, c]) => c !== null));
      const clear = pr.filter(([, c]) => c === null).map(([k]) => k);
      await tx
        .insert(priorityProfiles)
        .values({ assessmentVersionId: versionId, userId, ratings: set })
        .onConflictDoUpdate({
          target: priorityProfiles.assessmentVersionId,
          set: {
            ratings: sql`(${priorityProfiles.ratings} || ${JSON.stringify(set)}::jsonb) - ${`{${clear.join(',')}}`}::text[]`,
            updatedAt: new Date(),
          },
        });
    }
    for (const [rowKey, severity] of Object.entries(w.boundaries)) {
      if (severity === null) {
        await tx.delete(boundaryDeclarations).where(and(eq(boundaryDeclarations.assessmentVersionId, versionId), eq(boundaryDeclarations.rowKey, rowKey)));
      } else {
        await tx
          .insert(boundaryDeclarations)
          .values({ assessmentVersionId: versionId, userId, rowKey, severity })
          .onConflictDoUpdate({ target: [boundaryDeclarations.assessmentVersionId, boundaryDeclarations.rowKey], set: { severity, confirmation: null, confirmedAt: null } });
      }
    }
    await tx.update(assessments).set({ updatedAt: new Date() }).where(eq(assessments.userId, userId));
  });
}

export class DraftClosedError extends Error {
  constructor() {
    super('This assessment version is no longer open for changes.');
  }
}

/**
 * Freezes the draft (architecture: "Submit creates a frozen version"): drops answers to branches that are
 * not shown (D-048), stamps the 15.2 confirmation on every non-negotiable row, marks the version
 * SUBMITTED (the trigger then refuses any change) and points the assessment at it. Guarded on status.
 */
export async function submitDraft(
  userId: string,
  versionId: string,
  opts: { dropItems: string[]; confirmation: 'FIRM' | 'REVIEW_FIRST' | null },
): Promise<boolean> {
  return withUser(userId, async (tx) => {
    if (opts.dropItems.length) {
      await tx.delete(responses).where(and(eq(responses.assessmentVersionId, versionId), inArray(responses.itemId, opts.dropItems)));
    }
    await tx
      .update(boundaryDeclarations)
      .set({ confirmation: opts.confirmation, confirmedAt: opts.confirmation ? new Date() : null })
      .where(and(eq(boundaryDeclarations.assessmentVersionId, versionId), eq(boundaryDeclarations.severity, 'NON_NEGOTIABLE')));
    const done = await tx
      .update(assessmentVersions)
      .set({ status: 'SUBMITTED' })
      .where(and(eq(assessmentVersions.id, versionId), eq(assessmentVersions.status, 'IN_PROGRESS')))
      .returning({ id: assessmentVersions.id });
    if (!done.length) return false;
    await tx.update(assessments).set({ currentVersionId: versionId, status: 'COMPLETED', updatedAt: new Date() }).where(eq(assessments.userId, userId));
    return true;
  });
}
