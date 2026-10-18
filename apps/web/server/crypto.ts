import 'server-only';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

// Application-level encryption for free text (16.1) and custom-question wording (technical architecture
// - mvp.md, "Sensitive text": AES-256-GCM, key rotation through a key-version column). Keys come from
// FIELD_ENCRYPTION_KEY_V<n> (32 bytes, base64); new writes use FIELD_ENCRYPTION_KEY_CURRENT.
// Stored form: base64(iv[12] ‖ tag[16] ‖ ciphertext).

function key(version: number): Buffer {
  const raw = process.env[`FIELD_ENCRYPTION_KEY_V${version}`];
  if (!raw) throw new Error(`FIELD_ENCRYPTION_KEY_V${version} is not set (see apps/web/.env.example)`);
  const k = Buffer.from(raw, 'base64');
  if (k.length !== 32) throw new Error(`FIELD_ENCRYPTION_KEY_V${version} must be 32 bytes, base64-encoded`);
  return k;
}

function currentVersion(): number {
  const v = Number(process.env.FIELD_ENCRYPTION_KEY_CURRENT ?? '1');
  if (!Number.isInteger(v) || v < 1) throw new Error('FIELD_ENCRYPTION_KEY_CURRENT must be a positive integer');
  return v;
}

export function encryptField(plain: string): { enc: string; keyVersion: number } {
  const keyVersion = currentVersion();
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(keyVersion), iv);
  const body = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return { enc: Buffer.concat([iv, c.getAuthTag(), body]).toString('base64'), keyVersion };
}

export function decryptField(enc: string, keyVersion: number): string {
  const buf = Buffer.from(enc, 'base64');
  const d = createDecipheriv('aes-256-gcm', key(keyVersion), buf.subarray(0, 12));
  d.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString('utf8');
}
