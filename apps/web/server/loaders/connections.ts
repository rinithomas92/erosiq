import 'server-only';
import { cache } from 'react';
import { DIMENSIONS, type BalanceBand, type ConfidenceGrade, type PairBand } from '@erosiq/content';
import { requireProfile } from '@/server/auth/session';
import { decryptField } from '@/server/crypto';
import { photosEnabled, viewUrl } from '@/server/files/r2';
import { getOwnAssessment } from '@/server/db/queries/assessment';
import { getVisibleResult, listOwnConnections, ownSessionAnswers, type ConnectionRow } from '@/server/db/queries/sessions';
import { progressOf, questionsFor, type PersonProgress, type QuestionToAnswer } from '@/server/domain/sessions';
import type { StoredMap } from '@/server/domain/map';
import type { FreeResult } from '@/server/domain/scores';
import { freeResultFor } from '@/server/domain/scores';
import { isUnlocked } from '@/server/db/queries/reports';
import { billView } from '@/server/domain/bills';

// Server-rendered connection data (Branding pages 17, 19–21). Partner data is limited to the display
// card (first name, avatar); the map is the shared derived result; everything else is the caller's own.

export type ConnectionStatus =
  | 'request-received'
  | 'request-sent'
  | 'invite-sent'
  | 'invite-expired'
  | 'answering'
  /** My assessment is done: review the summary and confirm. */
  | 'review'
  /** I confirmed; waiting for my partner to finish or confirm. */
  | 'waiting-partner'
  | 'analyzing'
  | 'failed'
  | 'map-ready'
  | 'declined'
  | 'ended';

export interface ConnectionView {
  id: string;
  /** The readable session number, for example CS-1001. */
  code: string;
  /** Done / not done for each person while the connection is open. Never any answers. */
  progress?: { me: PersonProgress; partner: PersonProgress };
  role: 'inviter' | 'invitee';
  status: ConnectionStatus;
  /** Partner's first name once they have joined; before that the inviter's own label, if any. */
  name: string | null;
  avatarKey: string | null;
  /** Signed, short-lived photo URL when the partner added a photo. */
  photoUrl: string | null;
  /** For a request by ID that hasn't been answered: the ID the inviter typed. */
  erosId: string | null;
  createdAt: Date;
  joinedAt: Date | null;
  /** Where the session bill stands for this person (map-ready connections only). */
  bill?: 'CHOOSE' | 'I_PAID_HALF' | 'PARTNER_PAID_HALF' | 'PAID';
}

function statusOf(c: ConnectionRow, me: string): ConnectionStatus {
  const inviter = c.participantAId === me;
  switch (c.state) {
    case 'INVITE_CREATED':
    case 'WAITING_FOR_JOIN':
      if (c.participantBId) return inviter ? 'request-sent' : 'request-received';
      return c.invite && c.invite.expiresAt < new Date() ? 'invite-expired' : 'invite-sent';
    case 'JOINED':
    case 'WAITING_FOR_ASSESSMENT':
      return 'answering';
    case 'READY_FOR_ANALYSIS':
    case 'ANALYZING':
      return 'analyzing';
    case 'FAILED':
      return 'failed';
    case 'RESULTS_READY':
      return 'map-ready';
    case 'DECLINED':
      return 'declined';
    default:
      return 'ended';
  }
}

function view(c: ConnectionRow, me: string): ConnectionView {
  const inviter = c.participantAId === me;
  const status = statusOf(c, me);
  const joined = Boolean(c.joinedAt) && c.partner;
  // Before someone accepts a request by ID, the inviter sees only the ID they typed (D-062).
  const label = c.invite?.labelEnc && c.invite.keyVersion ? decryptField(c.invite.labelEnc, c.invite.keyVersion) : null;
  return {
    id: c.id,
    code: `CS-${c.publicNo}`,
    role: inviter ? 'inviter' : 'invitee',
    status,
    name: joined || !inviter ? (c.partner?.firstName ?? null) : label,
    avatarKey: joined || !inviter ? (c.partner?.avatarKey ?? null) : null,
    photoUrl: joined || !inviter ? viewUrl(c.partner?.photoKey ?? null) : null,
    erosId: status === 'request-sent' ? (c.partner?.erosId ?? null) : null,
    createdAt: c.createdAt,
    joinedAt: c.joinedAt,
  };
}

/** Splits "answering" into answering, review and waiting-partner using done / not done for each person. */
async function withProgress(v: ConnectionView, me: string): Promise<ConnectionView> {
  if (v.status !== 'answering') return v;
  const progress = await progressOf(me, v.id);
  if (!progress) return v;
  const status: ConnectionStatus = progress.me.confirmed ? 'waiting-partner' : progress.me.assessment ? 'review' : 'answering';
  return { ...v, status, progress };
}

export const listConnections = cache(async (): Promise<ConnectionView[]> => {
  const { user } = await requireProfile();
  const views = await Promise.all((await listOwnConnections(user.id)).map((c) => withProgress(view(c, user.id), user.id)));
  return Promise.all(views.map(async (v) => (v.status === 'map-ready' ? { ...v, bill: (await billView(user.id, v.id))?.state } : v)));
});

export interface MapView {
  pair: { lower: PairBand; upper: PairBand; capped: boolean } | null;
  pairLabel: string;
  balance: BalanceBand | null;
  dimensions: { key: string; name: string; measures: string; band: { lower: PairBand; upper: PairBand } | null; confidence: ConfidenceGrade | null; consideration: boolean }[];
  considerations: { dimension: string; name: string; hard: boolean }[];
  myVersion: number | null;
  theirVersion: number | null;
  createdAt: Date;
}

const DIM_NAME: Record<string, string> = { ...Object.fromEntries(DIMENSIONS.map((d) => [d.key, d.name])), PN: 'What you each look for in a partner' };

export interface ConnectionDetail extends ConnectionView {
  map: MapView | null;
  /** Math v5 free result (overall Index, consideration flag, signature anchors), the same for both people. */
  free: FreeResult | null;
  unlocked: boolean;
  /** The caller's part for this connection, while it is open. */
  part: {
    assessment: 'none' | 'in-progress' | 'submitted';
    assessmentVersion: number | null;
    questions: (QuestionToAnswer & { answer: string | null; answerText: string | null })[];
  } | null;
}

// Cached per request: the page, the report access check and the bill loaders all ask for the same connection.
export const getConnection = cache(async (id: string): Promise<ConnectionDetail | null> => {
  const { user } = await requireProfile();
  const [row] = await listOwnConnections(user.id, id);
  if (!row) return null;
  const base = await withProgress(view(row, user.id), user.id);
  let map: MapView | null = null;
  let free: FreeResult | null = null;
  let unlocked = false;
  if (row.state === 'RESULTS_READY') {
    [free, unlocked] = await Promise.all([freeResultFor(user.id, id), isUnlocked(user.id, id)]);
    const r = await getVisibleResult(user.id, id);
    if (r) {
      const m = r.dimensionBands as StoredMap;
      const partnerId = row.participantAId === user.id ? row.participantBId : row.participantAId;
      map = {
        pair: m.pair,
        pairLabel: r.pairBand,
        balance: (r.balanceBand as BalanceBand) ?? null,
        dimensions: DIMENSIONS.map((d) => ({
          key: d.key,
          name: d.name,
          measures: d.measures,
          band: m.dimensions[d.key]?.band ?? null,
          confidence: m.dimensions[d.key]?.confidence ?? null,
          consideration: m.considerations.some((c) => c.dimension === d.key),
        })),
        considerations: m.considerations.map((c) => ({ ...c, name: DIM_NAME[c.dimension] ?? c.dimension })),
        myVersion: m.versions[user.id] ?? null,
        theirVersion: partnerId ? (m.versions[partnerId] ?? null) : null,
        createdAt: r.createdAt,
      };
    }
  }
  let part: ConnectionDetail['part'] = null;
  if (row.state === 'WAITING_FOR_ASSESSMENT' || row.state === 'JOINED') {
    const [{ assessment, open }, qs, own] = await Promise.all([getOwnAssessment(user.id), questionsFor(user.id, id), ownSessionAnswers(user.id, id)]);
    const submitted = assessment.versions.find((v) => v.id === assessment.currentVersionId);
    const answerOf = (q: QuestionToAnswer) => own.find((a) => a.kind === q.kind && a.questionRef === q.ref);
    part = {
      assessment: submitted ? 'submitted' : open ? 'in-progress' : 'none',
      assessmentVersion: submitted?.versionNo ?? null,
      questions: (qs?.questions ?? []).map((q) => {
        const a = answerOf(q);
        const value =
          a == null ? null : a.code === 'UNSURE' ? 'UNSURE' : typeof a.value === 'number' ? String(Math.round(a.value * 4) + 1) : typeof a.value === 'string' ? a.value : null;
        const answerText = a?.valueEnc && a.keyVersion ? decryptField(a.valueEnc, a.keyVersion) : null;
        return { ...q, answer: value, answerText };
      }),
    };
  }
  return { ...base, map, free, unlocked, part };
});

/** A signed view URL for one's own photo (pages can't import server/files directly). */
export const photoUrlFor = (key: string | null) => viewUrl(key);
export const photosOn = () => photosEnabled();
