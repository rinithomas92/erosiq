// "Until deployment: local only, zero cost, no new services." Every existing integration must do nothing, without
// crashing, when its key is missing: photos (R2), email (Resend) and error reporting (Sentry). These run with no
// keys at all.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const KEYS = ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET', 'RESEND_API_KEY', 'SENTRY_DSN', 'NEXT_PUBLIC_SENTRY_DSN'];
const saved: Record<string, string | undefined> = {};
beforeEach(() => {
  for (const k of KEYS) {
    saved[k] = process.env[k];
    delete process.env[k];
  }
});
afterEach(() => {
  for (const k of KEYS) if (saved[k] === undefined) delete process.env[k];
  else process.env[k] = saved[k];
  vi.restoreAllMocks();
});

describe('integrations without keys', () => {
  it('photos are off: no upload URL, no view URL, nothing thrown', async () => {
    const r2 = await import('./files/r2');
    expect(r2.photosEnabled()).toBe(false);
    expect(r2.uploadUrl('k', 'image/png', 10)).toBeNull();
    expect(r2.viewUrl('k')).toBeNull();
    expect(r2.viewUrl(null)).toBeNull();
  });

  it('email goes to the console notifier, which logs recipient, subject and body', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const mail = await import('./notify/email');
    await mail.sendStatusEmail(`nokey-${Date.now()}@test.erosiq.local`, 'nudge', 'A subject', 'A neutral line', 'http://localhost:3000/c/x');
    const logged = info.mock.calls.map((c) => String(c[0])).join('\n');
    expect(logged).toContain('to: nokey-');
    expect(logged).toContain('subject: A subject');
    expect(logged).toContain('A neutral line');
  });

  it('error reporting registers without a DSN and does nothing', async () => {
    const inst = await import('../instrumentation');
    await expect(Promise.resolve(inst.register())).resolves.not.toThrow();
  });
});
