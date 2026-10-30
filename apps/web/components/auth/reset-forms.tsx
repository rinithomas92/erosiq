'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { authClient } from '@/lib/auth-client';
import { isEmail, PASSWORD_RULES, passwordProblems } from '@/lib/auth-identifiers';

const field =
  'h-12 w-full rounded-[12px] border border-ctl bg-(--surface) px-4 text-base text-fg placeholder:text-muted focus:border-accent focus:outline-none focus:ring-[3px] focus:ring-[color-mix(in_srgb,var(--accent)_20%,transparent)]';
const card = 'w-full max-w-[460px] rounded-card border border-line bg-surface p-6 sm:p-8';

/** Asks for an email and sends a reset link. Always answers the same way, so it never reveals whether an account exists. */
export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!isEmail(email)) return setProblem('Enter an email address like name@example.com.');
    setProblem(null);
    setBusy(true);
    await authClient.requestPasswordReset({ email: email.trim(), redirectTo: '/reset-password' }).catch(() => undefined);
    setBusy(false);
    setSent(true);
  }
  return (
    <div className={`${card} flex flex-col gap-5`}>
      <h1 className="font-display text-h2 font-normal">Reset your password</h1>
      {sent ? (
        <p role="status" className="text-muted">
          If there’s an account with that email, a reset link is on its way. It works for one hour.
        </p>
      ) : (
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <p className="text-muted">Enter your email and we’ll send a link to choose a new password.</p>
          <label htmlFor="fp-email" className="text-[14px] font-semibold">
            Email
          </label>
          <input id="fp-email" type="email" autoComplete="email" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
          {problem && (
            <p role="alert" className="text-[14px] font-semibold text-err">
              {problem}
            </p>
          )}
          <Button type="submit" disabled={busy}>
            {busy ? 'Sending…' : 'Send reset link'}
          </Button>
        </form>
      )}
      <Link href="/sign-in" className="text-[14px] font-semibold underline">
        Back to sign in
      </Link>
    </div>
  );
}

/** Chooses a new password from the emailed link (the token arrives in the address). */
export function ResetPasswordForm({ token }: { token: string | null }) {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return setProblem('This link isn’t valid. Ask for a new one.');
    const issues = passwordProblems(password);
    if (issues.length) return setProblem(`Your password needs: ${issues.join(', ').toLowerCase()}.`);
    setBusy(true);
    const { error } = await authClient.resetPassword({ newPassword: password, token });
    setBusy(false);
    if (error) return setProblem('This link has expired or was already used. Ask for a new one.');
    router.push('/sign-in');
  }
  return (
    <form onSubmit={submit} noValidate className={`${card} flex flex-col gap-4`}>
      <h1 className="font-display text-h2 font-normal">Choose a new password</h1>
      <label htmlFor="rp-pw" className="text-[14px] font-semibold">
        New password
      </label>
      <input id="rp-pw" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
      <ul className="flex flex-col gap-1 text-small text-muted">
        {PASSWORD_RULES.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
      {problem && (
        <p role="alert" className="text-[14px] font-semibold text-err">
          {problem}
        </p>
      )}
      <Button type="submit" disabled={busy}>
        {busy ? 'Saving…' : 'Save new password'}
      </Button>
    </form>
  );
}
