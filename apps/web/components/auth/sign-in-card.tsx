'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useState } from 'react';
import { CircleAlert, CirclePlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { authClient } from '@/lib/auth-client';
import { OtpInput } from './otp-input';

const ATTEMPTS = 3;
const RESEND_SECONDS = 30;

/**
 * 02 · Sign up / Log in (Branding wireframe 02): Google or a one-time code on one card. The beta uses
 * email codes in the phone slot (docs/decisions.md D-013); the layout and states are the wireframe's.
 */
export function SignInCard({ googleEnabled }: { googleEnabled: boolean }) {
  const router = useRouter();
  const emailId = useId();
  const [step, setStep] = useState<'start' | 'code'>('start');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [tries, setTries] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter an email address like name@example.com.');
      return;
    }
    setBusy(true);
    const { error: err } = await authClient.emailOtp.sendVerificationOtp({ email: email.trim(), type: 'sign-in' });
    setBusy(false);
    if (err) {
      setError(err.status === 429 ? 'Too many codes requested. Try again in an hour.' : 'We couldn’t send a code just now. Try again in a moment.');
      return;
    }
    setStep('code');
    setCode('');
    setTries(0);
    setResendIn(RESEND_SECONDS);
  }

  async function verify(e?: React.FormEvent) {
    e?.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setError('Enter all 6 digits.');
      return;
    }
    setBusy(true);
    setError(null);
    const { error: err } = await authClient.signIn.emailOtp({ email: email.trim(), otp: code });
    if (!err) {
      router.push('/welcome');
      return;
    }
    setBusy(false);
    const used = tries + 1;
    setTries(used);
    setCode('');
    const left = ATTEMPTS - used;
    setError(
      err.status === 429
        ? 'Too many tries. Wait a moment, then send a new code.'
        : left > 0
          ? `That code didn’t match. ${left} ${left === 1 ? 'try' : 'tries'} left.`
          : 'That code has expired. Send a new one.',
    );
  }

  return (
    <div className="w-full max-w-[440px] rounded-card border border-line bg-surface p-6 sm:p-8">
      {step === 'start' ? (
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <p className="text-small font-bold tracking-[0.08em] text-muted uppercase">Step 1 of 2</p>
            <h1 className="font-display text-h2 font-normal">Sign up or log in</h1>
          </div>
          {googleEnabled && (
            <>
              <Button variant="secondary" onClick={() => authClient.signIn.social({ provider: 'google', callbackURL: '/welcome' })}>
                <CirclePlus aria-hidden />
                Continue with Google
              </Button>
              <div className="flex items-center gap-3 text-label text-muted">
                <span className="h-px flex-1 bg-line" />
                or use your email
                <span className="h-px flex-1 bg-line" />
              </div>
            </>
          )}
          <form className="flex flex-col gap-4" onSubmit={sendCode} noValidate>
            <div className="flex flex-col gap-2">
              <label htmlFor={emailId} className="text-label font-semibold">
                Email
              </label>
              <input
                id={emailId}
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={error ? true : undefined}
                aria-describedby={`${emailId}-hint`}
                className="min-h-12 rounded-control border border-ctl bg-surface px-4 text-base text-fg placeholder:text-muted"
              />
              <p id={`${emailId}-hint`} className="text-small text-muted">
                We’ll email you a 6-digit code.
              </p>
            </div>
            {error && <ErrorLine text={error} />}
            <Button type="submit" disabled={busy}>
              {busy ? 'Sending…' : 'Send code'}
            </Button>
          </form>
          <p className="text-small text-muted">
            By continuing you agree to the <Link href="/privacy#terms" className="underline">Terms</Link> and{' '}
            <Link href="/privacy" className="underline">Privacy Policy</Link>. You must be 18 or over to use ErosIQ.
          </p>
        </div>
      ) : (
        <form className="flex flex-col gap-6" onSubmit={verify} noValidate>
          <div className="flex flex-col gap-2">
            <p className="text-small font-bold tracking-[0.08em] text-muted uppercase">Step 2 of 2</p>
            <h1 className="font-display text-h2 font-normal">Enter the code</h1>
            <p className="text-muted">
              Sent to <span className="font-semibold text-fg">{email.trim()}</span> ·{' '}
              <button type="button" className="underline" onClick={() => { setStep('start'); setError(null); }}>
                Change email
              </button>
            </p>
          </div>
          <OtpInput value={code} onChange={setCode} invalid={Boolean(error)} disabled={busy || tries >= ATTEMPTS} />
          <div role="alert" aria-live="assertive">{error && <ErrorLine text={error} />}</div>
          <Button type="submit" disabled={busy || tries >= ATTEMPTS}>
            {busy ? 'Checking…' : 'Verify and continue'}
          </Button>
          <p className="text-small text-muted">
            Didn’t get it?{' '}
            {resendIn > 0 ? (
              <span className="tabular">Resend in 0:{String(resendIn).padStart(2, '0')}</span>
            ) : (
              <button type="button" className="font-semibold text-fg underline" onClick={() => sendCode()}>
                Send a new code
              </button>
            )}
          </p>
        </form>
      )}
    </div>
  );
}

function ErrorLine({ text }: { text: string }) {
  return (
    <p className="flex items-start gap-2 text-label font-semibold text-err">
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      {text}
    </p>
  );
}
