import 'server-only';
import { NOTIFICATIONS, type NotificationKind } from '@erosiq/content';
import { requireProfile } from '@/server/auth/session';
import { ownNotifications, reminderEmails, researchConsent } from '@/server/db/queries/account';
import { listConnections } from './connections';

export async function settingsData(): Promise<{ research: boolean; reminders: boolean }> {
  const { user } = await requireProfile();
  const [research, reminders] = await Promise.all([researchConsent(user.id), reminderEmails(user.id)]);
  return { research, reminders };
}

export interface UpdateView {
  id: string;
  text: string;
  href: string | null;
  unread: boolean;
  createdAt: Date;
}

/** Home "Updates": the caller's notifications in their fixed wording, with the partner's first name only. */
export async function homeUpdates(): Promise<UpdateView[]> {
  const { user } = await requireProfile();
  const [rows, conns] = await Promise.all([ownNotifications(user.id, 8), listConnections()]);
  const name = new Map(conns.map((c) => [c.id, c.name]));
  return rows
    .filter((r) => r.kind in NOTIFICATIONS)
    .map((r) => ({
      id: r.id,
      text: NOTIFICATIONS[r.kind as NotificationKind].text.replace('{name}', (r.sessionId && name.get(r.sessionId)) || 'Someone'),
      href: r.sessionId && name.has(r.sessionId) ? `/c/${r.sessionId}` : null,
      unread: !r.readAt,
      createdAt: r.createdAt,
    }));
}
