import 'server-only';
import { cookies, headers } from 'next/headers';
import { keyedHash } from './hash';

/** The httpOnly cookie that proxy.ts sets on /shield pages: a random id, used only as a keyed hash for sign-up velocity. */
export const DEVICE_COOKIE = 'erosiq-did';

export interface RequestSignals {
  /** Raw IP, for rate limiting only (hashed inside the limiter); never stored or logged. */
  ip: string | null;
  ipHash: string | null;
  deviceHash: string | null;
}

/** Vercel sets these headers itself (a client can't spoof them there); locally they are absent. */
export async function requestSignals(): Promise<RequestSignals> {
  const h = await headers();
  const ip = (h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0] ?? '').trim() || null;
  const did = (await cookies()).get(DEVICE_COOKIE)?.value ?? null;
  return { ip, ipHash: ip ? keyedHash('ip', ip) : null, deviceHash: did ? keyedHash('device', did) : null };
}
