'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { Check, CircleAlert, Eye, EyeOff, Loader2, Mail, Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { authClient } from '@/lib/auth-client';
import { isEmail, normalizePhone, PASSWORD_RULES, passwordProblems, placeholderEmailForPhone } from '@/lib/auth-identifiers';
import { checkAccount } from '@/server/actions/auth';
import { cn } from '@/lib/utils';

type Mode = 'sign-in' | 'sign-up';
type Method = 'email' | 'phone';
type Problem = { text: string; link?: { href: string; label: string } };

const field =
  'h-12 w-full rounded-[12px] border border-ctl bg-(--surface) px-4 text-base text-fg placeholder:text-muted focus:border-accent focus:outline-none focus:ring-[3px] focus:ring-[color-mix(in_srgb,var(--accent)_20%,transparent)]';

/** Better Auth answers with { error: { status, code, message } }; turn it into a sentence a person can act on. */
function errorCode(e: unknown): { status?: number; code?: string } {
  const x = e as { status?: number; code?: string } | null;
  return { status: x?.status, code: x?.code };
}

/**
 * Sign up and Sign in (D-090): Google, email + password, or phone number + password. No codes yet.
 * TODO(verification): once email and SMS sending are live, verify the address or number after sign-up
 * (emailAndPassword.requireEmailVerification; phoneNumber plugin sendOTP + requireVerification) before
 * treating it as proven.
 */
export function AuthForm({ mode, googleEnabled, next }: { mode: Mode; googleEnabled: boolean; next?: string | null }) {
  const router = useRouter();
  const id = useId();
  const [method, setMethod] = useState<Method>('email');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const [keep, setKeep] = useState(true);
  const signUp = mode === 'sign-up';
  const other = signUp ? { href: '/sign-in', label: 'Sign in instead' } : { href: '/sign-up', label: 'Create an account' };
  const pwProblems = passwordProblems(password);

  function validate(): { value: string } | null {
    if (method === 'email') {
      if (!isEmail(identifier)) {
        setProblem({ text: 'Enter an email address like name@example.com.' });
        return null;
      }
      return { value: identifier.trim() };
    }
    const p = normalizePhone(identifier);
    if (!p) {
      setProblem({ text: 'Enter a mobile number with 10 digits, or with a country code like +91.' });
      return null;
    }
    return { value: p };
  }

  async function explainSignInFailure(value: string, status?: number) {
    if (status === 429) return setProblem({ text: 'Too many attempts. Wait a few minutes, then try again.' });
    const c = await checkAccount({ kind: method, value });
    if (c.ok && !c.exists) {
      return setProblem({
        text: method === 'email' ? 'There’s no account with this email yet.' : 'There’s no account with this number yet.',
        link: { href: '/sign-up', label: 'Create an account' },
      });
    }
    if (c.ok && !c.hasPassword) {
      return setProblem({ text: 'This account was created with Google or an email code and has no password. Use Continue with Google.' });
    }
    setProblem({ text: 'That password isn’t right. Check it and try again.' });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setProblem(null);
    const v = validate();
    if (!v) return;
    if (signUp && pwProblems.length) return setProblem({ text: `Your password needs: ${pwProblems.join(', ').toLowerCase()}.` });
    if (!password) return setProblem({ text: 'Enter your password.' });
    setBusy(true);
    try {
      if (signUp) {
        if (method === 'phone') {
          const c = await checkAccount({ kind: 'phone', value: v.value });
          if (c.ok && c.exists) return setProblem({ text: 'An account with this number already exists.', link: { href: '/sign-in', label: 'Sign in instead' } });
        }
        const body =
          method === 'email'
            ? { email: v.value, password, name: v.value.split('@')[0]! }
            : // A phone-only account needs a placeholder email on a reserved domain; nothing is sent to it.
              { email: placeholderEmailForPhone(v.value), password, name: 'ErosIQ member', phoneNumber: v.value };
        const { error } = await authClient.signUp.email(body as Parameters<typeof authClient.signUp.email>[0]);
        if (error) {
          const { status, code } = errorCode(error);
          if (code?.startsWith('USER_ALREADY_EXISTS') || status === 422) {
            return setProblem({ text: 'An account with this email already exists.', link: { href: '/sign-in', label: 'Sign in instead' } });
          }
          if (status === 429) return setProblem({ text: 'Too many attempts. Wait a few minutes, then try again.' });
          return setProblem({ text: 'We couldn’t create your account just now. Try again in a moment.' });
        }
      } else {
        const { error } =
          method === 'email'
            ? await authClient.signIn.email({ email: v.value, password, rememberMe: keep })
            : await authClient.signIn.phoneNumber({ phoneNumber: v.value, password, rememberMe: keep });
        if (error) return await explainSignInFailure(v.value, errorCode(error).status);
      }
      router.push(next ?? '/welcome');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="w-full max-w-[460px] rounded-card border border-line bg-surface p-6 sm:p-8">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-h2 font-normal">{signUp ? 'Create your account' : 'Welcome back'}</h1>
          <p className="text-muted">
            {signUp ? 'Already have an account? ' : 'New to ErosIQ? '}
            <Link href={other.href} className="font-semibold text-fg underline">
              {other.label}
            </Link>
          </p>
        </div>

        {googleEnabled && (
          <>
            <Button variant="secondary" type="button" onClick={() => authClient.signIn.social({ provider: 'google', callbackURL: next ?? '/welcome' })}>
              <GoogleMark />
              Continue with Google
            </Button>
            <div className="flex items-center gap-3 text-label text-muted">
              <span className="h-px flex-1 bg-line" />
              or
              <span className="h-px flex-1 bg-line" />
            </div>
          </>
        )}

        <div role="tablist" aria-label="Sign-in method" className="grid h-11 grid-cols-2 gap-1 rounded-full bg-tint p-1">
          {(['email', 'phone'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={method === m}
              onClick={() => {
                setMethod(m);
                setIdentifier('');
                setProblem(null);
              }}
              className={cn('flex items-center justify-center gap-2 rounded-full text-[15px] font-semibold', method === m ? 'bg-(--surface) text-fg shadow-[0_1px_3px_rgba(0,0,0,0.1)]' : 'text-muted hover:text-fg')}
            >
              {m === 'email' ? <Mail aria-hidden className="size-4" /> : <Phone aria-hidden className="size-4" />}
              {m === 'email' ? 'Email' : 'Phone'}
            </button>
          ))}
        </div>

        <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
          <div className="flex flex-col gap-2">
            <label htmlFor={`${id}-id`} className="text-[14px] font-semibold">
              {method === 'email' ? 'Email' : 'Mobile number'}
            </label>
            <input
              id={`${id}-id`}
              type={method === 'email' ? 'email' : 'tel'}
              inputMode={method === 'email' ? 'email' : 'tel'}
              autoComplete={method === 'email' ? 'email' : 'tel'}
              placeholder={method === 'email' ? 'name@example.com' : '98765 43210'}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className={field}
            />
            {method === 'phone' && <p className="text-small text-muted">Indian numbers can skip the +91.</p>}
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label htmlFor={`${id}-pw`} className="text-[14px] font-semibold">
                Password
              </label>
              {!signUp && method === 'email' && (
                <Link href="/forgot-password" className="text-[14px] font-semibold text-accent underline">
                  Forgot password?
                </Link>
              )}
            </div>
            <div className="relative">
              <input
                id={`${id}-pw`}
                type={show ? 'text' : 'password'}
                autoComplete={signUp ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-describedby={signUp ? `${id}-rules` : undefined}
                className={cn(field, 'pr-14')}
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                aria-label={show ? 'Hide password' : 'Show password'}
                aria-pressed={show}
                className="absolute top-1/2 right-1.5 grid size-10 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-tint hover:text-fg"
              >
                {show ? <EyeOff aria-hidden className="size-5" /> : <Eye aria-hidden className="size-5" />}
              </button>
            </div>
            {signUp && (
              <ul id={`${id}-rules`} className="flex flex-col gap-1 text-small">
                {PASSWORD_RULES.map((r) => {
                  const ok = password.length > 0 && !pwProblems.includes(r);
                  return (
                    <li key={r} className={cn('flex items-center gap-2', ok ? 'text-fg' : 'text-muted')}>
                      <Check aria-hidden className={cn('size-4', ok ? 'opacity-100' : 'opacity-30')} strokeWidth={2.5} />
                      {r}
                      <span className="sr-only">{ok ? '(done)' : '(not yet)'}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div role="alert" aria-live="assertive">
            {problem && (
              <p className="flex items-start gap-2 text-label font-semibold text-err">
                <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                <span>
                  {problem.text}{' '}
                  {problem.link && (
                    <Link href={problem.link.href} className="underline">
                      {problem.link.label}
                    </Link>
                  )}
                </span>
              </p>
            )}
          </div>

          {!signUp && (
            <label className="flex items-center gap-2 text-[14px]">
              <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} className="size-4 accent-(--accent)" />
              Keep me signed in
            </label>
          )}
          <Button type="submit" disabled={busy}>
            {busy && <Loader2 aria-hidden className="animate-spin" />}
            {busy ? (signUp ? 'Creating your account…' : 'Signing in…') : signUp ? 'Create account' : 'Sign in'}
          </Button>
        </form>

        {!signUp ? (
          <p className="text-center text-[13px] text-muted">
            By signing in you agree to our{' '}
            <Link href="/privacy#terms" className="underline">
              Terms
            </Link>{' '}
            and{' '}
            <Link href="/privacy" className="underline">
              Privacy Policy
            </Link>
            .
          </p>
        ) : (
        <p className="text-small text-muted">
          By continuing you agree to the{' '}
          <Link href="/privacy#terms" className="underline">
            Terms
          </Link>{' '}
          and{' '}
          <Link href="/privacy" className="underline">
            Privacy Policy
          </Link>
          . You must be 18 or over to use ErosIQ.
        </p>
        )}
      </div>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5">
      <path fill="currentColor" d="M21.6 12.23c0-.68-.06-1.36-.18-2.02H12v3.82h5.4a4.62 4.62 0 0 1-2 3.03v2.5h3.24c1.9-1.75 2.96-4.33 2.96-7.33Z" />
      <path fill="currentColor" opacity=".75" d="M12 22c2.7 0 4.97-.9 6.63-2.43l-3.24-2.5c-.9.6-2.04.95-3.39.95-2.6 0-4.81-1.76-5.6-4.12H3.06v2.58A10 10 0 0 0 12 22Z" />
      <path fill="currentColor" opacity=".55" d="M6.4 13.9a6 6 0 0 1 0-3.8V7.52H3.06a10 10 0 0 0 0 8.96L6.4 13.9Z" />
      <path fill="currentColor" opacity=".85" d="M12 5.98c1.47 0 2.79.5 3.83 1.5l2.87-2.87A9.62 9.62 0 0 0 12 2a10 10 0 0 0-8.94 5.52L6.4 10.1C7.19 7.74 9.4 5.98 12 5.98Z" />
    </svg>
  );
}
