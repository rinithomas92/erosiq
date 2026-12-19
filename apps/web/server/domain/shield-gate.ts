import 'server-only';
import { badgesFor } from '@/server/db/queries/shield';
import { getSessionParticipants } from '@/server/db/queries/sessions';

// The gate, kept apart from server/domain/shield.ts so session code can use it without a circular import.
// Reads go through the person's own request (RLS): they see their own badge row and their partner's yes/no "passed".

/** True when this person has finished ErosShield (level PASSED). */
export async function isShieldPassed(userId: string): Promise<boolean> {
  return (await badgesFor(userId, [userId])).get(userId)?.passed === true;
}

/** Both people in a connection are Passed. False for a connection the caller isn't in. */
export async function bothPassedInSession(userId: string, sessionId: string): Promise<boolean> {
  const s = await getSessionParticipants(userId, sessionId);
  if (!s?.partnerId) return false;
  const m = await badgesFor(userId, [userId, s.partnerId]);
  return m.get(userId)?.passed === true && m.get(s.partnerId)?.passed === true;
}
