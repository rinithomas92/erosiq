'use client';

import { useEffect, useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CircleCheck, Mail, Phone } from 'lucide-react';
import { SHIELD_STEPS as T } from '@erosiq/content';
import { sendCode, verifyCode, type SendCodeResult, type VerifyCodeResult } from '@/server/actions/shield';
import { Button } from '@/components/ui/button';
import { FormProblem, ShieldCard, fieldClass } from './ui';

// Layer 1: prove possession of a phone and an email with a one-time code. This is NOT a login method.

type Channel = 'phone' | 'email';

interface Props {
  phone: { verified: boolean; fixed: boolean };
  email: { verified: boolean; viaGoogle: boolean; needsInput: boolean; fixed: boolean };
}

export function ContactStep({ phone, email }: Props) {
  return (
    <div className="flex flex-col gap-5">
      <OtpPanel channel="phone" verified={phone.verified} fixed={phone.fixed} needsInput={!phone.fixed} />
      <OtpPanel channel="email" verified={email.verified} fixed={email.fixed} needsInput={email.needsInput} viaGoogle={email.viaGoogle} />
    </div>
  );
}

function problemText(r: SendCodeResult | VerifyCodeResult): string | null {
  if (r.ok) return null;
  switch (r.reason) {
    case 'disposable':
      return T.disposable;
    case 'cooldown':
      return T.cooldown;
    case 'rate-limited':
      return T.rateLimited;
    case 'wrong':
      return `${T.wrong} ${'attemptsLeft' in r ? `${r.attemptsLeft} ${r.attemptsLeft === 1 ? 'try' : 'tries'} left.` : ''}`;
    case 'expired':
      return T.expired;
    case 'locked':
      return T.locked;
    case 'send-failed':
      return T.sendFailed;
    case 'invalid':
      return 'Please check what you typed and try again.';
    default:
      return 'That didn’t work. Please try again.';
  }
}

function OtpPanel({ channel, verified, fixed, needsInput, viaGoogle = false }: { channel: Channel; verified: boolean; fixed: boolean; needsInput: boolean; viaGoogle?: boolean }) {
  const router = useRouter();
  const id = useId();
  const [stage, setStage] = useState<'ask' | 'enter'>('ask');
  const [contact, setContact] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const Icon = channel === 'phone' ? Phone : Mail;
  const title = channel === 'phone' ? 'Phone' : 'Email';

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function send() {
    setBusy(true);
    setProblem(null);
    const r = await sendCode({ channel, ...(needsInput ? { contact } : {}) });
    setBusy(false);
    if (r.ok) {
      setStage('enter');
      setCode('');
      setWait(r.cooldownSeconds);
      return;
    }
    if (r.reason === 'already') return router.refresh();
    if (r.reason === 'cooldown' && r.retryAfterSeconds) setWait(r.retryAfterSeconds);
    setProblem(problemText(r));
  }

  async function check() {
    setBusy(true);
    setProblem(null);
    const r = await verifyCode({ channel, code });
    setBusy(false);
    if (r.ok) return router.refresh();
    setProblem(problemText(r));
    if (r.reason === 'locked' || r.reason === 'expired') setStage('ask');
  }

  if (verified) {
    return (
      <ShieldCard className="gap-2">
        <h2 className="flex items-center gap-2 font-display text-title font-medium">
          <CircleCheck aria-hidden className="size-6" /> {title} confirmed
        </h2>
        {viaGoogle && <p className="text-muted">{T.googleDone}</p>}
      </ShieldCard>
    );
  }

  return (
    <ShieldCard>
      <h2 className="flex items-center gap-2 font-display text-title font-medium">
        <Icon aria-hidden className="size-6" /> {title}
      </h2>
      {stage === 'ask' ? (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
          noValidate
        >
          {needsInput ? (
            <div className="flex flex-col gap-2">
              <label htmlFor={`${id}-c`} className="text-[14px] font-semibold">
                {channel === 'phone' ? T.phoneLabel : T.emailLabel}
              </label>
              <input
                id={`${id}-c`}
                className={fieldClass}
                type={channel === 'phone' ? 'tel' : 'email'}
                inputMode={channel === 'phone' ? 'tel' : 'email'}
                autoComplete={channel === 'phone' ? 'tel' : 'email'}
                value={contact}
                onChange={(e) => setContact(e.target.value)}
              />
              {channel === 'email' && <p className="text-small text-muted">{T.emailNeeded}</p>}
              {channel === 'phone' && <p className="text-small text-muted">Indian numbers can skip the +91.</p>}
            </div>
          ) : (
            <p className="text-muted">{channel === 'phone' ? T.fixedPhone : 'We’ll send the code to the email on your account.'}</p>
          )}
          {problem && <FormProblem>{problem}</FormProblem>}
          <Button type="submit" disabled={busy || (needsInput && contact.trim().length < 5) || wait > 0}>
            {busy ? 'Sending…' : wait > 0 ? `Wait ${wait}s` : T.send}
          </Button>
        </form>
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void check();
          }}
          noValidate
        >
          <div className="flex flex-col gap-2">
            <label htmlFor={`${id}-code`} className="text-[14px] font-semibold">
              {T.codeLabel}
            </label>
            <input
              id={`${id}-code`}
              className={`${fieldClass} tabular text-center text-[22px] tracking-[0.4em]`}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              pattern="[0-9]*"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              aria-describedby={`${id}-help`}
            />
            <p id={`${id}-help`} className="text-small text-muted">
              {T.codeHelp}
            </p>
          </div>
          {problem && <FormProblem>{problem}</FormProblem>}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={busy || code.length !== 6}>
              {busy ? 'Checking…' : T.verify}
            </Button>
            <Button type="button" variant="quiet" disabled={busy || wait > 0} onClick={() => void send()}>
              {wait > 0 ? `${T.resend} (${wait}s)` : T.resend}
            </Button>
          </div>
        </form>
      )}
      {fixed && channel === 'email' && stage === 'ask' && <span className="sr-only">Using your account email</span>}
    </ShieldCard>
  );
}
