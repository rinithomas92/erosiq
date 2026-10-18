import { redirect } from 'next/navigation';
import { getMyProfile } from '@/server/auth/session';

// Post-sign-in router: new people set up a profile; everyone else goes home.
export default async function WelcomeRouter() {
  const { profile } = await getMyProfile();
  redirect(profile ? '/home' : '/welcome/profile');
}
