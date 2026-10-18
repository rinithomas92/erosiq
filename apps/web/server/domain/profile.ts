import 'server-only';
import { LEGAL_VERSIONS } from '@erosiq/content';
import { upsertOwnProfile, type ProfileWrite } from '@/server/db/queries/profiles';
import { deleteUserCascade } from '@/server/db/mutations/accounts';
import { withSystem } from '@/server/db/system';
import { generateErosId, isAdult } from './identity';

export type CompleteProfileResult = { ok: true; created: boolean } | { ok: false; reason: 'underage' };

/**
 * Saves the caller's profile (architecture: "18+ gate", "ErosIQ ID", "Consent").
 * Under 18: no profile is created, the just-created sign-in account is deleted, and the attempt is
 * logged without the date of birth (keeps ErosIQ outside DPDP verifiable parental consent).
 */
export async function completeProfile(userId: string, data: ProfileWrite): Promise<CompleteProfileResult> {
  if (!isAdult(data.dateOfBirth)) {
    await withSystem({ action: 'signup.underage_blocked', targetType: 'user', targetId: userId }, (tx) => deleteUserCascade(tx, userId), {
      deletionRoutine: true,
    });
    return { ok: false, reason: 'underage' };
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const { created } = await upsertOwnProfile(userId, data, generateErosId(), LEGAL_VERSIONS);
      return { ok: true, created };
    } catch (e) {
      // 23505 on profiles_eros_id_unique: another person drew the same ID; draw again.
      const err = e as { code?: string; constraint?: string; cause?: { code?: string; constraint?: string } };
      const code = err.code ?? err.cause?.code;
      const constraint = err.constraint ?? err.cause?.constraint;
      if (code === '23505' && constraint?.includes('eros_id')) continue;
      throw e;
    }
  }
  throw new Error('Could not issue a unique ErosIQ ID');
}
