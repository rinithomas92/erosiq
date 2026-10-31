import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { GENDER_OPTIONS, INTENTION_OPTIONS, ORIENTATION_OPTIONS } from '@erosiq/content';
import { ageNow } from '@/lib/age';
import { ErosIdChip } from '@/components/connection/eros-id-chip';
import { Avatar } from '@/components/profile/avatar';
import { SignOutButtons } from '@/components/settings/sign-out-buttons';
import { DeleteAccount, ReminderToggle, ResearchToggle } from '@/components/settings/account-controls';
import { settingsData } from '@/server/loaders/account';
import { photoUrlFor, photosOn } from '@/server/loaders/connections';
import { PhotoPicker } from '@/components/settings/photo-picker';
import { cookies } from 'next/headers';
import { AppearanceSettings } from '@/components/theme/appearance-settings';
import { DECOR_KEY, THEME_KEY, pickDecor, pickTheme } from '@/themes';
import { requireProfile } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Settings' };

function Row({ title, detail, action }: { title: string; detail?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-b border-line/50 py-5 last:border-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-semibold">{title}</p>
        {detail && <div className="text-label text-muted">{detail}</div>}
      </div>
      {action}
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="flex flex-col gap-2">
      <h2 id={`${id}-h`} className="font-display text-title font-medium">
        {title}
      </h2>
      <div className="rounded-card border border-line bg-surface px-6">{children}</div>
    </section>
  );
}

const edit = (
  <Link href="/welcome/profile" className="self-start rounded-full border-2 border-ctl px-4 py-2 text-label font-semibold hover:bg-tint">
    Edit
  </Link>
);

// 26 · Settings & privacy  /settings (Branding wireframe 26).
// DPDP duties (architecture): download my data, delete account, research-use opt-in.
export default async function SettingsPage() {
  const [{ user, profile }, { research, reminders }, jar] = await Promise.all([requireProfile(), settingsData(), cookies()]);
  const theme = pickTheme(user.theme, jar.get(THEME_KEY)?.value);
  const decor = pickDecor(user.decor, jar.get(DECOR_KEY)?.value);
  const intention = INTENTION_OPTIONS.find((o) => o.code === profile.relationshipIntention)?.label;
  const gender = GENDER_OPTIONS.find((o) => o.code === profile.gender)?.label;
  const orientation = ORIENTATION_OPTIONS.find((o) => o.code === profile.orientation)?.label;
  const details = [ageNow(profile.dateOfBirth), gender, orientation, intention ? `Looking for ${intention.toLowerCase()}` : null].filter(Boolean).join(' · ');
  return (
    <div className="mx-auto flex max-w-[760px] flex-col gap-8">
      <h1 className="font-display text-h1 font-normal">Settings</h1>

      <Section id="profile" title="Profile">
        <Row
          title="Name & picture"
          detail={
            <span className="flex items-center gap-2">
              <Avatar avatarKey={profile.avatarKey} name={profile.firstName} size={28} photoUrl={photoUrlFor(profile.photoKey)} /> {profile.firstName}
            </span>
          }
          action={edit}
        />
        {photosOn() && (
          <Row title="Photo (optional)" detail="Shown only to people you’re connected with. Your initials are used otherwise." action={<PhotoPicker hasPhoto={Boolean(profile.photoKey)} />} />
        )}
        <Row title="Personal details" detail={details} action={edit} />
        <Row
          title="Sign-in"
          detail={user.email}
          action={
            <span className="flex gap-4 text-[14px] font-semibold">
              <Link href="/forgot-password" className="underline">
                Change password
              </Link>
              <Link href="/privacy#contact" className="underline">
                Change email
              </Link>
            </span>
          }
        />
        <Row title="ErosIQ ID" detail="Tap to copy. It shows nothing else about you." action={<ErosIdChip erosId={profile.erosId} />} />
      </Section>

      <Section id="privacy" title="Privacy">
        <Row
          title="What people you invite can see"
          detail="Your first name, picture, and your shared results. Never your answers, priorities or other connections."
        />
        <Row
          title="Help improve ErosIQ (research use)"
          detail="Optional. Lets us include your answers, without your name or contact details, in research that checks how well the assessment works. You can turn it off anytime."
          action={<ResearchToggle initial={research} />}
        />
        <Row
          title="Reminder email"
          detail="One email, 3 days after you join a connection, if your part is still unfinished. Never before you accept."
          action={<ReminderToggle initial={reminders} />}
        />
        <Row
          title="Download my data"
          detail="Everything ErosIQ holds about you, as a file."
          action={
            <a href="/api/me/export" download className="self-start rounded-full border-2 border-ctl px-4 py-2 text-label font-semibold hover:bg-tint">
              Download
            </a>
          }
        />
      </Section>

      <Section id="appearance" title="Appearance">
        <AppearanceSettings theme={theme} decor={decor} />
      </Section>

      <Section id="account" title="Account">
        <Row title="Sign out" action={<SignOutButtons />} />
        <Row title="Delete account" detail="Permanently removes your account and everything in it." action={<DeleteAccount />} />
      </Section>
    </div>
  );
}
