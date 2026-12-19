import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { maskEmail, maskPhone } from '../hash';
import type { IdOutcome, IdVerificationProvider, OtpSender, VideoIntroProvider } from './types';

// Free dev adapters. They refuse to run on a Vercel production deployment, so a forgotten env var can't ship them.

export function assertNotProduction(what: string): void {
  if (process.env.VERCEL_ENV === 'production') throw new Error(`The dev ${what} adapter must not run in production. Set a real provider in the environment.`);
}

/**
 * Phone codes: logged to the server console (masked number, the code itself) and written to
 * apps/web/.scratch/shield-otp/ (git-ignored) so end-to-end tests can read them. Nothing is sent anywhere.
 */
export const devPhoneOtpSender: OtpSender = {
  name: 'dev',
  async send({ target, code }) {
    assertNotProduction('OTP');
    const dir = path.join(process.cwd(), '.scratch', 'shield-otp');
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, `${target.replace(/\D/g, '')}.json`), JSON.stringify({ code, at: new Date().toISOString() }));
    console.info(`[shield dev OTP] phone ${maskPhone(target)}: code ${code}`);
  },
};

/** Email codes go through the existing Notifier (Resend when keyed, otherwise the console and .scratch/mail). */
export function notifierEmailOtpSender(send: (to: string, code: string) => Promise<void>): OtpSender {
  return {
    name: 'notifier',
    async send({ target, code }) {
      await send(target, code);
      if (!process.env.RESEND_API_KEY) console.info(`[shield dev OTP] email ${maskEmail(target)}: code ${code}`);
    },
  };
}

/**
 * The mock ID flow. Free and local: the tester picks the outcome (the `simulate` field, honoured only outside
 * production), and the default is a clean pass. No image is received; this proves the flow, not a person.
 */
export const mockIdProvider: IdVerificationProvider = {
  name: 'mock',
  async verify({ simulate }) {
    assertNotProduction('ID verification');
    const outcome: IdOutcome = simulate ?? 'VERIFIED';
    const confidence = outcome === 'VERIFIED' ? 0.97 : outcome === 'INCONCLUSIVE' ? 0.5 : outcome === 'UNREADABLE' ? 0.2 : 0.4;
    return { outcome, confidence, method: 'mock_id_v1' };
  },
};

/** Stub: Layer 5's call goes here once a provider exists. It never starts a call. */
export const stubVideoProvider: VideoIntroProvider = {
  name: 'stub',
  async createRoom() {
    return { available: false, ref: null, joinUrl: null };
  },
};
