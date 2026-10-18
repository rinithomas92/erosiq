import { databaseOk } from '@/server/db/queries/health';

// GET /api/health (architecture: Operations "uptime check every 5 minutes").
export const dynamic = 'force-dynamic';

export async function GET() {
  const db = await databaseOk();
  return Response.json({ ok: db, db }, { status: db ? 200 : 503, headers: { 'cache-control': 'no-store' } });
}
