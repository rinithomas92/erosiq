#!/usr/bin/env node
// `pnpm setup:env`: creates apps/web/.env from .env.example (if missing) and fills the secrets local
// development needs with fresh random values. Never overwrites a value that is already set; never
// touches third-party keys (Google, Resend, Razorpay, R2, Sentry), which stay empty locally.
import { randomBytes } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../apps/web');
const env = path.join(web, '.env');
if (!existsSync(env)) copyFileSync(path.join(web, '.env.example'), env);

const fill = {
  BETTER_AUTH_SECRET: () => randomBytes(32).toString('base64'),
  FIELD_ENCRYPTION_KEY_V1: () => randomBytes(32).toString('base64'),
  INVITE_COOKIE_SECRET: () => randomBytes(32).toString('base64'),
  CRON_SECRET: () => randomBytes(24).toString('hex'),
  RAZORPAY_WEBHOOK_SECRET: () => `whsec_local_${randomBytes(12).toString('hex')}`,
};
let text = readFileSync(env, 'utf8');
const filled = [];
for (const [k, make] of Object.entries(fill)) {
  const re = new RegExp(`^${k}=[ \\t]*$`, 'm');
  if (re.test(text)) {
    text = text.replace(re, `${k}=${make()}`);
    filled.push(k);
  }
}
writeFileSync(env, text);
console.log(filled.length ? `apps/web/.env: generated ${filled.join(', ')}` : 'apps/web/.env: local secrets already set');
