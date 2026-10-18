import 'server-only';
import { presign } from './presign';

// Cloudflare R2 for optional profile photos (architecture: "Files"): private bucket, presigned direct
// upload from the browser, short-lived signed URLs to view. Off unless all four R2 variables are set.

function cfg() {
  const { R2_ACCOUNT_ID: account, R2_ACCESS_KEY_ID: id, R2_SECRET_ACCESS_KEY: secret, R2_BUCKET: bucket } = process.env;
  return account && id && secret && bucket ? { host: `${account}.r2.cloudflarestorage.com`, id, secret, bucket } : null;
}

export const photosEnabled = () => cfg() !== null;

export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

export function uploadUrl(key: string, contentType: string, size: number): string | null {
  const c = cfg();
  if (!c) return null;
  return presign({
    method: 'PUT',
    host: c.host,
    path: `/${c.bucket}/${key}`,
    region: 'auto',
    accessKeyId: c.id,
    secretAccessKey: c.secret,
    expiresSeconds: 300,
    now: new Date(),
    headers: { 'content-type': contentType, 'content-length': String(size) },
  });
}

/** A 10-minute signed URL to show a photo; never a public link. */
export function viewUrl(key: string | null): string | null {
  const c = cfg();
  if (!c || !key) return null;
  return presign({ method: 'GET', host: c.host, path: `/${c.bucket}/${key}`, region: 'auto', accessKeyId: c.id, secretAccessKey: c.secret, expiresSeconds: 600, now: new Date() });
}
