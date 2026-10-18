import { redirect } from 'next/navigation';
import { getMyProfile } from '@/server/auth/session';
import { pendingInvitePath } from '@/server/loaders/invite';

// Post-sign-in router: new people set up a profile; a remembered invite goes back to its accept screen;
// everyone else goes home.
export default async function WelcomeRouter() {
  const { user, profile } = await getMyProfile();
  if (!profile) redirect('/welcome/profile');
  redirect((await pendingInvitePath(user.id)) ?? '/home');
}
