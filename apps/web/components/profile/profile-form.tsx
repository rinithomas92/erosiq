'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useState, useTransition, type ReactNode } from 'react';
import { Check, CircleAlert, ShieldCheck } from 'lucide-react';
import { AVATAR_KEYS, GENDER_OPTIONS, INTENTION_OPTIONS, ORIENTATION_OPTIONS } from '@erosiq/content';
import { Button } from '@/components/ui/button';
import { authClient } from '@/lib/auth-client';
import { saveProfile, type ProfileInput } from '@/server/actions/profile';
import { cn } from '@/lib/utils';
import { Avatar } from './avatar';

export interface ProfileDefaults {
  firstName: string;
  day: string;
  month: string;
  year: string;
  gender: string | null;
  orientation: string | null;
  intention: string | null;
  avatarKey: string;
}

const field = 'min-h-12 w-full rounded-control border border-ctl bg-surface px-4 text-base text-fg';

/**
 * 03 · Profile setup (Branding wireframe 03). Date of birth + 18+ gate; orientation is private. Says in one
 * sentence who sees what. TODO(Branding wireframe 03 "Upload a photo"; R2): photo upload once R2 is set up.
 */
export function ProfileForm({ defaults, mode }: { defaults: ProfileDefaults; mode: 'create' | 'edit' }) {
  const router = useRouter();
  const ids = { name: useId(), dob: useId(), gender: useId(), orientation: useId(), intention: useId(), avatars: useId() };
  const [v, setV] = useState(defaults);
  const [errors, setErrors] = useState<Partial<Record<'firstName' | 'dateOfBirth' | 'form', string>>>({});
  const [underage, setUnderage] = useState(false);
  const [pending, start] = useTransition();
  const set = <K extends keyof ProfileDefaults>(k: K, val: ProfileDefaults[K]) => setV((s) => ({ ...s, [k]: val }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const input: ProfileInput = {
      firstName: v.firstName,
      day: v.day,
      month: v.month,
      year: v.year,
      gender: (v.gender || null) as ProfileInput['gender'],
      orientation: (v.orientation || null) as ProfileInput['orientation'],
      intention: (v.intention || null) as ProfileInput['intention'],
      avatarKey: v.avatarKey as ProfileInput['avatarKey'],
    };
    start(async () => {
      const r = await saveProfile(input);
      if (r.ok) {
        router.push(mode === 'edit' ? '/settings' : '/welcome/next');
        router.refresh();
      } else if (r.reason === 'underage') {
        await authClient.signOut().catch(() => {});
        setUnderage(true);
      } else if (r.reason === 'signed-out') {
        router.push('/sign-in');
      } else {
        setErrors(r.fieldErrors);
      }
    });
  }

  if (underage) {
    return (
      <section aria-live="polite" className="flex max-w-question flex-col gap-4 rounded-card border border-line bg-surface p-7">
        <h1 className="font-display text-h2 font-normal">ErosIQ is for people 18 and over</h1>
        <p className="text-muted">We can’t create an account for you yet, so we haven’t kept anything you entered on this page.</p>
        <Button asChild variant="secondary" className="self-start">
          <Link href="/">Back to ErosIQ</Link>
        </Button>
      </section>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-h1 font-normal tracking-[-0.01em]">{mode === 'edit' ? 'Your profile' : 'Tell us a little about you'}</h1>
        <p className="text-lead text-muted">This shapes how your results are written. It’s not a dating profile — nobody browses it.</p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:gap-12">
        <div className="flex flex-col gap-5">
          <Field id={ids.name} label="First name" hint="Shown to people you invite." error={errors.firstName}>
            <input id={ids.name} autoComplete="given-name" placeholder="Alex" value={v.firstName} onChange={(e) => set('firstName', e.target.value)} className={field} aria-invalid={errors.firstName ? true : undefined} />
          </Field>

          <fieldset className="flex flex-col gap-2" aria-describedby={`${ids.dob}-hint`}>
            <legend className="mb-2 text-label font-semibold">Date of birth</legend>
            <div className="grid grid-cols-[1fr_1fr_1.4fr] gap-2">
              {(['day', 'month', 'year'] as const).map((k) => (
                <label key={k} className="flex flex-col gap-1 text-small text-muted">
                  {k === 'day' ? 'Day' : k === 'month' ? 'Month' : 'Year'}
                  <input
                    inputMode="numeric"
                    autoComplete={`bday-${k}`}
                    placeholder={k === 'year' ? 'YYYY' : k === 'day' ? 'DD' : 'MM'}
                    maxLength={k === 'year' ? 4 : 2}
                    value={v[k]}
                    onChange={(e) => set(k, e.target.value.replace(/\D/g, ''))}
                    className={cn(field, 'tabular')}
                    aria-invalid={errors.dateOfBirth ? true : undefined}
                  />
                </label>
              ))}
            </div>
            <p id={`${ids.dob}-hint`} className="text-small text-muted">You need to be 18 or over. Only your age is used.</p>
            {errors.dateOfBirth && <ErrorLine text={errors.dateOfBirth} />}
          </fieldset>

          <Select id={ids.gender} label="Gender" value={v.gender} onChange={(x) => set('gender', x)} options={GENDER_OPTIONS} />
          <Select id={ids.orientation} label="Sexual orientation" hint="Private. Used only to word results correctly." value={v.orientation} onChange={(x) => set('orientation', x)} options={ORIENTATION_OPTIONS} />
          <Select id={ids.intention} label="What are you hoping for?" value={v.intention} onChange={(x) => set('intention', x)} options={INTENTION_OPTIONS} />
        </div>

        <section aria-labelledby={ids.avatars} className="flex flex-col gap-3">
          <h2 id={ids.avatars} className="font-display text-title font-medium">Profile picture</h2>
          <p className="text-muted">Pick a colour for your initials. You can change this later.</p>
          <div role="radiogroup" aria-labelledby={ids.avatars} className="flex flex-wrap gap-3">
            {AVATAR_KEYS.map((k, i) => {
              const on = v.avatarKey === k;
              return (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={`Colour ${i + 1}`}
                  onClick={() => set('avatarKey', k)}
                  className={cn('relative grid size-16 place-items-center rounded-full border-2 transition-colors', on ? 'border-sel-border' : 'border-transparent hover:border-line')}
                >
                  <Avatar avatarKey={k} name={v.firstName} size={56} />
                  {on && (
                    <span aria-hidden className="absolute -right-0.5 -bottom-0.5 grid size-6 animate-pop place-items-center rounded-full bg-sel-border text-sel">
                      <Check className="size-4" strokeWidth={3} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <div className="flex gap-3 rounded-panel bg-tint px-5 py-4 text-label">
        <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={1.8} />
        <p>
          <strong className="font-semibold">Who sees what:</strong> people you invite see your first name and picture. Everything else on this page
          stays private.
        </p>
      </div>

      {errors.form && <ErrorLine text={errors.form} />}
      <div className="flex justify-end">
        <Button type="submit" disabled={pending} className="w-full sm:w-auto">
          {pending ? 'Saving…' : mode === 'edit' ? 'Save changes' : 'Save and continue'}
        </Button>
      </div>
    </form>
  );
}

function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string | undefined; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-label font-semibold">
        {label}
      </label>
      {children}
      {hint && <p className="text-small text-muted">{hint}</p>}
      {error && <ErrorLine text={error} />}
    </div>
  );
}

function Select({ id, label, hint, value, onChange, options }: { id: string; label: string; hint?: string; value: string | null; onChange: (v: string | null) => void; options: readonly { code: string; label: string }[] }) {
  return (
    <Field id={id} label={label} {...(hint ? { hint } : {})}>
      <select id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} className={field}>
        <option value="">Select…</option>
        {options.map((o) => (
          <option key={o.code} value={o.code}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

function ErrorLine({ text }: { text: string }) {
  return (
    <p role="alert" className="flex items-start gap-2 text-label font-semibold text-err">
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      {text}
    </p>
  );
}
