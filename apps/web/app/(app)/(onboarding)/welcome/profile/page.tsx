import type { Metadata } from 'next';
import { OnboardingHeader } from '@/components/onboarding/onboarding-header';
import { ProfileForm } from '@/components/profile/profile-form';
import { getMyProfile } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Your profile' };

// 03 · Profile setup  /welcome/profile (also the edit screen from Settings).
export default async function ProfilePage() {
  const { profile: p } = await getMyProfile();
  const [year = '', month = '', day = ''] = p?.dateOfBirth.split('-') ?? [];
  return (
    <>
      <OnboardingHeader right={<span className="text-label text-muted">{p ? 'Profile' : 'Setting up · 1 of 2'}</span>} />
      <main id="main" className="mx-auto max-w-app px-4 py-10 sm:px-8 sm:py-14">
        <ProfileForm
          mode={p ? 'edit' : 'create'}
          defaults={{
            firstName: p?.firstName ?? '',
            day: day.replace(/^0/, ''),
            month: month.replace(/^0/, ''),
            year,
            gender: p?.gender ?? null,
            orientation: p?.orientation ?? null,
            intention: p?.relationshipIntention ?? null,
            avatarKey: p?.avatarKey ?? 'avatar-01',
          }}
        />
      </main>
    </>
  );
}
