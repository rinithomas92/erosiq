import 'server-only';
import { eq, sql } from 'drizzle-orm';
import { withUser } from '../client';
import { shieldProfiles } from '../schema';

// What a person may read about ErosShield through their own request (RLS): their own row's status columns, and
// the yes/no badges of themselves and of the people they share a connection with. Nothing else.

export interface OwnShield {
  level: 'NOT_STARTED' | 'IN_PROGRESS' | 'PASSED' | 'NEEDS_REVIEW' | 'RESTRICTED';
  phoneVerified: boolean;
  emailVerified: boolean;
  selfieConsent: boolean;
  idConsent: boolean;
  livenessPassed: boolean;
  idOptIn: boolean;
  idRequired: boolean;
  /** VERIFIED | INCONCLUSIVE | MISMATCH | DOB_MISMATCH | UNREADABLE | null */
  idOutcome: string | null;
  passedAt: Date | null;
}

export async function getOwnShield(userId: string): Promise<OwnShield | null> {
  return withUser(userId, async (tx) => {
    const [p] = await tx
      .select({
        level: shieldProfiles.level,
        phone: shieldProfiles.phoneVerifiedAt,
        email: shieldProfiles.emailVerifiedAt,
        selfieConsent: shieldProfiles.selfieConsentAt,
        idConsent: shieldProfiles.idConsentAt,
        live: shieldProfiles.livenessPassedAt,
        idOptIn: shieldProfiles.idOptIn,
        idRequired: shieldProfiles.idRequired,
        idOutcome: shieldProfiles.idOutcome,
        passedAt: shieldProfiles.passedAt,
      })
      .from(shieldProfiles)
      .where(eq(shieldProfiles.userId, userId))
      .limit(1);
    if (!p) return null;
    return {
      level: p.level,
      phoneVerified: p.phone !== null,
      emailVerified: p.email !== null,
      selfieConsent: p.selfieConsent !== null,
      idConsent: p.idConsent !== null,
      livenessPassed: p.live !== null,
      idOptIn: p.idOptIn,
      idRequired: p.idRequired,
      idOutcome: p.idOutcome,
      passedAt: p.passedAt,
    };
  });
}

export interface Badges {
  /** Finished ErosShield. The only thing a partner learns about someone's progress. */
  passed: boolean;
  phoneVerified: boolean;
  livePersonVerified: boolean;
  identityVerified: boolean;
}

export const NO_BADGES: Badges = { passed: false, phoneVerified: false, livePersonVerified: false, identityVerified: false };

/** Badges for me and for people I share a connection with (the view returns nobody else). */
export async function badgesFor(viewerId: string, userIds: readonly string[]): Promise<Map<string, Badges>> {
  const out = new Map<string, Badges>();
  if (!userIds.length) return out;
  return withUser(viewerId, async (tx) => {
    const r = await tx.execute<{ user_id: string; passed: boolean; phone_verified: boolean; live_person_verified: boolean; identity_verified: boolean }>(
      sql`select user_id, passed, phone_verified, live_person_verified, identity_verified from shield_badges where user_id in (${sql.join(userIds.map((u) => sql`${u}`), sql`, `)})`,
    );
    for (const x of r.rows) out.set(x.user_id, { passed: x.passed, phoneVerified: x.phone_verified, livePersonVerified: x.live_person_verified, identityVerified: x.identity_verified });
    return out;
  });
}
