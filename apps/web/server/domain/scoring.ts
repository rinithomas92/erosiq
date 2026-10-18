import 'server-only';
import { LIVE_SCORING, SCORING_VERSION_FILES, SCORING_VERSIONS } from '@erosiq/content/scoring';
import { withSystem } from '@/server/db/system';
import { approveScoring, liveScoringId, makeScoringLive, roleOf, scoringRow } from '@/server/db/mutations/ops';

// Which scoring version is live (technical architecture - mvp.md, "Configuration and versions": admin
// approval and the scoring_versions row decide). The config itself always comes from the repo file of
// that id, and must match the approved row's hash, so an edited file can never score silently.

/** Key-sorted JSON: jsonb reorders keys, so this is how the stored row and the repo file are compared. */
export function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`).join(',')}}`;
  return JSON.stringify(v);
}

type Config = (typeof SCORING_VERSIONS)[keyof typeof SCORING_VERSIONS];

let cache: { id: string; at: number; cfg: Config } | null = null;

export async function liveScoring(): Promise<Config> {
  if (cache && Date.now() - cache.at < 60_000) return cache.cfg;
  const id = await withSystem({ action: 'scoring.live_read', targetType: 'scoring_versions' }, (tx) => liveScoringId(tx)).catch(() => null);
  const cfg = (id && SCORING_VERSIONS[id as keyof typeof SCORING_VERSIONS]) || LIVE_SCORING;
  cache = { id: cfg.version, at: Date.now(), cfg };
  return cfg;
}

export type ScoringAdminOutcome = { ok: true } | { ok: false; reason: 'forbidden' | 'unknown' | 'hash-mismatch' | 'wrong-state' };

async function guard(adminId: string, id: string): Promise<ScoringAdminOutcome | null> {
  return withSystem({ action: 'admin.scoring_check', actorId: adminId, targetType: 'scoring_versions', targetId: id }, async (tx) => {
    if ((await roleOf(tx, adminId)) !== 'admin') return { ok: false, reason: 'forbidden' } as const;
    const row = await scoringRow(tx, id);
    const file = SCORING_VERSION_FILES[id as keyof typeof SCORING_VERSION_FILES];
    if (!row || !file) return { ok: false, reason: 'unknown' } as const;
    if (canonical(row.config) !== canonical(file)) return { ok: false, reason: 'hash-mismatch' } as const;
    return null;
  });
}

export async function approveVersion(adminId: string, id: string): Promise<ScoringAdminOutcome> {
  const bad = await guard(adminId, id);
  if (bad) return bad;
  const ok = await withSystem({ action: 'admin.scoring_approved', actorId: adminId, targetType: 'scoring_versions', targetId: id }, (tx) => approveScoring(tx, id, adminId));
  return ok ? { ok: true } : { ok: false, reason: 'wrong-state' };
}

export async function makeLive(adminId: string, id: string): Promise<ScoringAdminOutcome> {
  const bad = await guard(adminId, id);
  if (bad) return bad;
  const ok = await withSystem({ action: 'admin.scoring_made_live', actorId: adminId, targetType: 'scoring_versions', targetId: id }, (tx) => makeScoringLive(tx, id));
  cache = null;
  return ok ? { ok: true } : { ok: false, reason: 'wrong-state' };
}
