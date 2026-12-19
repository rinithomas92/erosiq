import 'server-only';
import { sendOtpEmail } from '@/server/notify/email';
import { devPhoneOtpSender, mockIdProvider, notifierEmailOtpSender, stubVideoProvider } from './dev';
import type { IdVerificationProvider, OtpChannel, OtpSender, VideoIntroProvider } from './types';

// Provider registry. Pick an adapter by env var; an unknown name fails loudly instead of silently falling back.
//   SHIELD_OTP_PROVIDER_PHONE   dev (default)         -> add e.g. msg91 here when DLT registration is done
//   SHIELD_OTP_PROVIDER_EMAIL   notifier (default)    -> the existing Resend / console Notifier
//   SHIELD_ID_PROVIDER          mock (default)
//   SHIELD_VIDEO_PROVIDER       stub (default)

function pick<T>(label: string, name: string, adapters: Record<string, T>): T {
  const a = adapters[name];
  if (!a) throw new Error(`Unknown ${label} "${name}". Available: ${Object.keys(adapters).join(', ')}.`);
  return a;
}

export function otpSender(channel: OtpChannel): OtpSender {
  if (channel === 'phone') return pick('SHIELD_OTP_PROVIDER_PHONE', process.env.SHIELD_OTP_PROVIDER_PHONE ?? 'dev', { dev: devPhoneOtpSender });
  return pick('SHIELD_OTP_PROVIDER_EMAIL', process.env.SHIELD_OTP_PROVIDER_EMAIL ?? 'notifier', { notifier: notifierEmailOtpSender(sendOtpEmail) });
}

export const idProvider = (): IdVerificationProvider => pick('SHIELD_ID_PROVIDER', process.env.SHIELD_ID_PROVIDER ?? 'mock', { mock: mockIdProvider });

export const videoProvider = (): VideoIntroProvider => pick('SHIELD_VIDEO_PROVIDER', process.env.SHIELD_VIDEO_PROVIDER ?? 'stub', { stub: stubVideoProvider });

export type { IdOutcome, IdResult, IdVerificationProvider, OtpChannel, OtpSender, VideoIntroProvider, VideoRoom } from './types';
