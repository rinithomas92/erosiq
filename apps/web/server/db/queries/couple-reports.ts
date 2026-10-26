import 'server-only';
import { and, eq } from 'drizzle-orm';
import type { CouplePayload, PrivatePayload } from '@erosiq/engine';
import { withUser } from '../client';
import { coupleReports, privateReports } from '../schema';

// Couple report v2 reads, under RLS: the Together report by the two participants once the session is paid;
// a private report by its owner alone. Anyone else gets no row, which the pages turn into a 404.

export interface StoredCouple {
  payload: CouplePayload;
  templateVersion: string;
  copyVersion: string;
  illustrationVersion: string;
  generatedAt: Date;
}
export interface StoredPrivate extends Omit<StoredCouple, 'payload'> {
  payload: PrivatePayload;
}

export async function getCoupleReport(userId: string, sessionId: string): Promise<StoredCouple | null> {
  return withUser(userId, async (tx) => {
    const [r] = await tx.select().from(coupleReports).where(eq(coupleReports.sessionId, sessionId)).limit(1);
    return r ? { payload: r.payload as CouplePayload, templateVersion: r.templateVersion, copyVersion: r.copyVersion, illustrationVersion: r.illustrationVersion, generatedAt: r.generatedAt } : null;
  });
}

export async function getPrivateReport(userId: string, sessionId: string): Promise<StoredPrivate | null> {
  return withUser(userId, async (tx) => {
    const [r] = await tx
      .select()
      .from(privateReports)
      .where(and(eq(privateReports.sessionId, sessionId), eq(privateReports.ownerId, userId)))
      .limit(1);
    return r ? { payload: r.payload as PrivatePayload, templateVersion: r.templateVersion, copyVersion: r.copyVersion, illustrationVersion: r.illustrationVersion, generatedAt: r.generatedAt } : null;
  });
}
