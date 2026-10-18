import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { getCurrentUser } from '@/server/auth/session';
import { PHOTO_MAX_BYTES, PHOTO_TYPES, uploadUrl } from '@/server/files/r2';

// POST /api/uploads/avatar (architecture: Route handlers): a presigned R2 upload URL for the caller's own
// photo. Image types only, 2 MB max (the size is signed, so a bigger file is refused by R2).
export const runtime = 'nodejs';

const input = z.object({ type: z.enum(PHOTO_TYPES), size: z.number().int().min(1).max(PHOTO_MAX_BYTES) }).strict();

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  const p = input.safeParse(await req.json().catch(() => null));
  if (!p.success) return new Response(null, { status: 400 });
  const key = `avatars/${user.id}/${randomBytes(12).toString('hex')}.${p.data.type.split('/')[1]}`;
  const url = uploadUrl(key, p.data.type, p.data.size);
  if (!url) return new Response(null, { status: 404 });
  return Response.json({ url, key });
}
