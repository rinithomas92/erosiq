import 'server-only';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Resend } from 'resend';
import { createElement } from 'react';
import { e2eTestMode } from '@/server/test-mode';
import { OtpEmail, renderEmail, StatusEmail } from './templates';

// Email through a Notifier (architecture: "Email / files"): Resend when RESEND_API_KEY is set, otherwise the console
// notifier, which logs the email it would send and writes it to apps/web/.scratch/mail/ (git-ignored) so local
// sign-in and end-to-end tests work offline with no key and no account.

interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Where an email goes. Resend when a key is set; otherwise the console (and the local mail folder). No hosted service is needed to run. */
export interface Notifier {
  send(mail: Mail, tag?: string): Promise<void>;
}

export const resendNotifier = (key: string): Notifier => ({
  async send(mail) {
    const from = process.env.EMAIL_FROM ?? 'ErosIQ <hello@erosiq.app>';
    const { error } = await new Resend(key).emails.send({ from, ...mail });
    if (error) throw new Error(`Resend: ${error.name}`);
  },
});

/** Logs the email it would send (recipient, subject, body) and keeps a copy in apps/web/.scratch/mail (git-ignored), which the sign-in tests read. */
export const consoleNotifier: Notifier = {
  async send(mail, tag) {
    if (process.env.NODE_ENV === 'production' && !e2eTestMode()) throw new Error('RESEND_API_KEY is not set');
    const dir = path.join(process.cwd(), '.scratch', 'mail');
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, `${mail.to.toLowerCase()}${tag ? `.${tag}` : ''}.json`), JSON.stringify({ ...mail, at: new Date().toISOString() }, null, 2));
    console.info(`[dev mail] to: ${mail.to} | subject: ${mail.subject}
${mail.text}`);
  },
};

const notifier = (): Notifier => (process.env.RESEND_API_KEY ? resendNotifier(process.env.RESEND_API_KEY) : consoleNotifier);

async function send(mail: Mail, tag?: string): Promise<void> {
  return notifier().send(mail, tag);
}

/** Sign-in code. Contains no relationship detail. The text body keeps the "code is NNNNNN" phrase tests read. */
export async function sendOtpEmail(to: string, otp: string): Promise<void> {
  const { html } = await renderEmail(createElement(OtpEmail, { otp }));
  const text = `Your ErosIQ code is ${otp}. It works for 5 minutes.

If you didn't ask for this, you can ignore this email.`;
  return send({ to, subject: `${otp} is your ErosIQ code`, text, html });
}

/** Status emails (architecture: Notifications): a neutral line and a safe deep link; never a score or answer. */
export async function sendStatusEmail(to: string, kind: string, subject: string, line: string, link: string): Promise<void> {
  const { html, text } = await renderEmail(createElement(StatusEmail, { line, link }));
  return send({ to, subject, text, html }, kind);
}

/** Password reset link. Console notifier in dev (no paid provider needed); Resend when a key is set. */
export async function sendResetEmail(to: string, url: string): Promise<void> {
  const text = `Use this link to choose a new ErosIQ password. It works for one hour.\n\n${url}\n\nIf you didn't ask for this, you can ignore this email.`;
  const html = `<p>Use this link to choose a new ErosIQ password. It works for one hour.</p><p><a href="${url}">Choose a new password</a></p><p>If you didn't ask for this, you can ignore this email.</p>`;
  return send({ to, subject: 'Reset your ErosIQ password', text, html }, 'reset');
}
