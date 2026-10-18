import 'server-only';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { withUser } from '../client';
import { consents, notifications } from '../schema';

// The caller's own consents and notifications (owner-only under RLS).

export async function researchConsent(userId: string): Promise<boolean> {
  return withUser(userId, async (tx) => {
    const [c] = await tx
      .select({ granted: consents.granted })
      .from(consents)
      .where(and(eq(consents.userId, userId), eq(consents.kind, 'research')))
      .orderBy(desc(consents.createdAt))
      .limit(1);
    return c?.granted ?? false;
  });
}

/** Consents are append-only: changing your mind adds a new record. */
export async function recordResearchConsent(userId: string, granted: boolean, version: string): Promise<void> {
  await withUser(userId, (tx) => tx.insert(consents).values({ userId, kind: 'research', documentVersion: version, granted }).then(() => undefined));
}

export async function ownConsents(userId: string) {
  return withUser(userId, (tx) =>
    tx.select({ kind: consents.kind, documentVersion: consents.documentVersion, granted: consents.granted, at: consents.createdAt }).from(consents).where(eq(consents.userId, userId)),
  );
}

export async function ownNotifications(userId: string, limit = 20) {
  return withUser(userId, (tx) =>
    tx
      .select({ id: notifications.id, kind: notifications.kind, sessionId: notifications.sessionId, readAt: notifications.readAt, createdAt: notifications.createdAt })
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(limit),
  );
}

export async function markAllRead(userId: string): Promise<void> {
  await withUser(userId, (tx) => tx.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.userId, userId), isNull(notifications.readAt))).then(() => undefined));
}
