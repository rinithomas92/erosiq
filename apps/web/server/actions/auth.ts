'use server';

import { headers } from 'next/headers';
import { z } from 'zod';
import { isEmail, normalizePhone } from '@/lib/auth-identifiers';
import { accountByIdentifier } from '@/server/db/queries/auth-lookup';
import { consumeQuota } from '@/server/db/queries/rate-limit';

// Friendlier sign-in and sign-up errors (D-090): after Better Auth refuses a sign-in, the form asks whether
// the identifier has an account at all, so it can say "no account, sign up" instead of "wrong password".
// This tells a visitor whether an address or number is registered, so it is rate limited per client.

export type AccountCheckResult = { ok: true; exists: boolean; hasPassword: boolean } | { ok: false; reason: 'invalid' | 'busy' };

const input = z.object({ kind: z.enum(['email', 'phone']), value: z.string().min(3).max(320) }).strict();

export async function checkAccount(raw: { kind: 'email' | 'phone'; value: string }): Promise<AccountCheckResult> {
  const p = input.safeParse(raw);
  if (!p.success) return { ok: false, reason: 'invalid' };
  const value = p.data.kind === 'email' ? p.data.value.trim() : normalizePhone(p.data.value);
  if (!value || (p.data.kind === 'email' && !isEmail(value))) return { ok: false, reason: 'invalid' };
  const h = await headers();
  const client = h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
  if (!(await consumeQuota('account-check', client, 30, 10 * 60_000))) return { ok: false, reason: 'busy' };
  const r = await accountByIdentifier(p.data.kind, value);
  return { ok: true, ...r };
}
