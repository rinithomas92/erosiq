import 'server-only';
import { NOTIFICATIONS, type NotificationKind } from '@erosiq/content';
import { withSystem } from '@/server/db/system';
import { emailOf, insertNotification, profileCard } from '@/server/db/mutations/sessions';
import { sendStatusEmail } from '@/server/notify/email';
import { isPlaceholderEmail } from '@/lib/auth-identifiers';

// In-app notifications plus the emails the architecture lists (Notifications table). Called after the state
// change has committed; a failed email never undoes anything (it's logged without content).

const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000').replace(/\/$/, '');

export async function notify(userId: string, kind: NotificationKind, opts: { sessionId?: string | null; otherId?: string | null } = {}): Promise<void> {
  try {
    const { email, name } = await withSystem({ action: `notify.${kind}`, targetType: 'user', targetId: userId }, async (tx) => {
      await insertNotification(tx, userId, kind, opts.sessionId ?? null);
      const other = opts.otherId ? await profileCard(tx, opts.otherId) : null;
      return { email: NOTIFICATIONS[kind].email ? await emailOf(tx, userId) : null, name: other?.firstName ?? 'Someone' };
    });
    const e = NOTIFICATIONS[kind].email;
    // db:demo sets EROSIQ_SKIP_EMAIL: its people have made-up addresses (in-app updates are still written).
    // Phone-only accounts carry a placeholder address that must never be mailed.
    if (e && email && !isPlaceholderEmail(email) && process.env.EROSIQ_SKIP_EMAIL !== '1') {
      const link = `${appUrl()}${opts.sessionId ? `/c/${opts.sessionId}` : '/home'}`;
      await sendStatusEmail(email, kind, e.subject, e.line.replace('{name}', name), link);
    }
  } catch (err) {
    console.error('notify failed', { kind, name: (err as Error).name });
  }
}
