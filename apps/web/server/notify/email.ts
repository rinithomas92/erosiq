import 'server-only';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Resend } from 'resend';
import { e2eTestMode } from '@/server/test-mode';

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

/** Sign-in code. Contains no relationship detail. */
export function sendOtpEmail(to: string, otp: string): Promise<void> {
  const text = `Your ErosIQ code is ${otp}. It works for 5 minutes.\n\nIf you didn't ask for this, you can ignore this email.`;
  const html = `<div style="font-family:system-ui,sans-serif;color:#48283F;max-width:480px">
<p style="font-size:17px">Your ErosIQ code is</p>
<p style="font-size:32px;font-weight:700;letter-spacing:6px;margin:8px 0">${otp}</p>
<p style="font-size:15px;color:#634E5B">It works for 5 minutes. If you didn't ask for this, you can ignore this email.</p>
</div>`;
  return send({ to, subject: `${otp} is your ErosIQ code`, text, html });
}

/** Status emails (architecture: Notifications): a neutral line and a safe deep link; never a score or answer. */
export function sendStatusEmail(to: string, kind: string, subject: string, line: string, link: string): Promise<void> {
  const text = `${line}

${link}

You're getting this because you use ErosIQ.`;
  const html = `<div style="font-family:system-ui,sans-serif;color:#48283F;max-width:480px">
<p style="font-size:17px">${line}</p>
<p><a href="${link}" style="display:inline-block;background:#48283F;color:#FAF6F3;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:600">Open ErosIQ</a></p>
<p style="font-size:13px;color:#634E5B">You're getting this because you use ErosIQ.</p>
</div>`;
  return send({ to, subject, text, html }, kind);
}
