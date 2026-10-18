import { getCurrentUser } from '@/server/auth/session';
import { exportMyData } from '@/server/loaders/export';

// GET /api/me/export: "Download my data" (Branding wireframe 26; DPDP). The caller's own data only, as JSON.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  const data = await exportMyData(user.id, user.email);
  return new Response(JSON.stringify(data, null, 2), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'content-disposition': 'attachment; filename="erosiq-my-data.json"', 'cache-control': 'private, no-store' },
  });
}
