import 'server-only';
import { NOTIFICATIONS, type NotificationKind } from '@erosiq/content';
import { withSystem } from '@/server/db/system';
import { emailOf, insertNotification, profileCard } from '@/server/db/mutations/sessions';
import { sendStatusEmail } from '@/server/notify/email';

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
    if (e && email) {
      const link = `${appUrl()}${opts.sessionId ? `/c/${opts.sessionId}` : '/home'}`;
      await sendStatusEmail(email, kind, e.subject, e.line.replace('{name}', name), link);
    }
  } catch (err) {
    console.error('notify failed', { kind, name: (err as Error).name });
  }
}
