import 'server-only';
import { eq } from 'drizzle-orm';
import { withUser } from '../client';
import { consents, profiles } from '../schema';

export interface OwnProfile {
  firstName: string;
  dateOfBirth: string;
  gender: string | null;
  orientation: string | null;
  relationshipIntention: string | null;
  avatarKey: string;
  erosId: string;
  photoKey: string | null;
}

/** The caller's own profile (RLS: owner only), or null before onboarding. */
export async function getOwnProfile(userId: string): Promise<OwnProfile | null> {
  return withUser(userId, async (tx) => {
    const [p] = await tx
      .select({
        firstName: profiles.firstName,
        dateOfBirth: profiles.dateOfBirth,
        gender: profiles.gender,
        orientation: profiles.orientation,
        relationshipIntention: profiles.relationshipIntention,
        avatarKey: profiles.avatarKey,
        erosId: profiles.erosId,
        photoKey: profiles.photoKey,
      })
      .from(profiles)
      .where(eq(profiles.userId, userId))
      .limit(1);
    return p ?? null;
  });
}

export interface ProfileWrite {
  firstName: string;
  dateOfBirth: string;
  gender: string | null;
  orientation: string | null;
  relationshipIntention: string | null;
  avatarKey: string;
}

/**
 * Creates the profile and its consent records in one transaction, or updates the editable fields if it
 * exists (the ErosIQ ID never changes). Postgres error 23505 on eros_id means a collision: the caller retries.
 */
export async function upsertOwnProfile(
  userId: string,
  data: ProfileWrite,
  newErosId: string,
  consentVersions: { terms: string; privacy_notice: string },
): Promise<{ created: boolean; erosId: string }> {
  return withUser(userId, async (tx) => {
    const [existing] = await tx.select({ erosId: profiles.erosId }).from(profiles).where(eq(profiles.userId, userId)).limit(1);
    if (existing) {
      await tx.update(profiles).set(data).where(eq(profiles.userId, userId));
      return { created: false, erosId: existing.erosId };
    }
    await tx.insert(profiles).values({ userId, ...data, erosId: newErosId });
    await tx.insert(consents).values([
      { userId, kind: 'terms', documentVersion: consentVersions.terms, granted: true },
      { userId, kind: 'privacy_notice', documentVersion: consentVersions.privacy_notice, granted: true },
    ]);
    return { created: true, erosId: newErosId };
  });
}
