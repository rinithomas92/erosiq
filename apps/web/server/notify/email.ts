import 'server-only';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Resend } from 'resend';
import { createElement } from 'react';
import { e2eTestMode } from '@/server/test-mode';
import { OtpEmail, renderEmail, StatusEmail } from './templates';

// Email through Resend (architecture: "Email / files"). Without RESEND_API_KEY outside production, mail is
// written to apps/web/.scratch/mail/ (git-ignored) so local sign-in and end-to-end tests work offline.

interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

async function send(mail: Mail, tag?: string): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  if (key) {
    const from = process.env.EMAIL_FROM ?? 'ErosIQ <hello@erosiq.app>';
    const { error } = await new Resend(key).emails.send({ from, ...mail });
    if (error) throw new Error(`Resend: ${error.name}`);
    return;
  }
  if (process.env.NODE_ENV === 'production' && !e2eTestMode()) throw new Error('RESEND_API_KEY is not set');
  const dir = path.join(process.cwd(), '.scratch', 'mail');
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, `${mail.to.toLowerCase()}${tag ? `.${tag}` : ''}.json`), JSON.stringify({ ...mail, at: new Date().toISOString() }, null, 2));
  console.info(`[dev mail] ${mail.subject} → ${mail.to} (saved in .scratch/mail)`);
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
