// `pnpm db:demo`: LOCAL ONLY. Creates demo people through the real code paths so every screen has data:
//   alex@demo.erosiq.local    admin; a finished assessment; a connection with Jamie whose map is ready;
//                             a pending request from Riley on Home
//   jamie@demo.erosiq.local   a finished assessment; the other side of that connection
//   riley@demo.erosiq.local   a finished assessment; has sent Alex a request by ErosIQ ID
//   sam@demo.erosiq.local     signed up with a profile only: start the assessment from scratch
// Sign in at /sign-in with the email (or Jamie's phone number) and the password DEMO_PASSWORD below.
// Set PAYMENTS_MODE=mock in apps/web/.env to click through the practice checkout.
// Re-running replaces the demo people.
import { config } from 'dotenv';
import path from 'node:path';
import { Pool } from 'pg';
import { randomBytes } from 'node:crypto';
import { hashPassword } from 'better-auth/crypto';
import { requireEnv, webRoot } from './shared';

config({ path: path.join(webRoot, '.env'), quiet: true });
process.env.EROSIQ_SKIP_EMAIL = '1';
const host = new URL(requireEnv('DATABASE_URL_OWNER')).hostname;
if (!['localhost', '127.0.0.1', '::1'].includes(host)) throw new Error(`db:demo refuses to run against ${host}; local database only.`);

const { ASSESSMENT_ITEMS, rowKeys } = await import('@/lib/assessment/flow');
const { toDraftWrite } = await import('@/server/assessment/answers');
const { openDraft, writeDraft } = await import('@/server/db/queries/assessment');
const { upsertOwnProfile } = await import('@/server/db/queries/profiles');
const { submitAssessment } = await import('@/server/domain/assessment');
const { deleteAccount } = await import('@/server/domain/account');
const sessions = await import('@/server/domain/sessions');
const { devSeedPassed } = await import('@/server/domain/shield');
const { savePersonalQuestion } = await import('@/server/db/queries/custom-questions');
const { toWrite } = await import('@/server/assessment/custom');

const auth = new Pool({ connectionString: requireEnv('DATABASE_URL_AUTH') });
/** Local demo only. Recorded here so nobody has to ask for it. */
const DEMO_PASSWORD = 'ErosIQ-demo-2026';
const PHONES: Record<string, string> = { jamie: '+919800000002' };

const PEOPLE = [
  { key: 'alex', name: 'Alex', intention: 'long-term', avatar: 'avatar-03', role: 'admin', seed: 1 },
  { key: 'jamie', name: 'Jamie', intention: 'long-term', avatar: 'avatar-01', role: 'user', seed: 2 },
  { key: 'riley', name: 'Riley', intention: 'exploring', avatar: 'avatar-04', role: 'user', seed: 5 },
  { key: 'sam', name: 'Sam', intention: 'not-sure', avatar: 'avatar-02', role: 'user', seed: 0 },
] as const;

async function person(p: (typeof PEOPLE)[number]) {
  const email = `${p.key}@demo.erosiq.local`;
  const old = await auth.query<{ id: string }>('select id from "user" where email = $1', [email]);
  for (const r of old.rows) await deleteAccount(r.id);
  const id = `demo-${p.key}-${randomBytes(4).toString('hex')}`;
  await auth.query('insert into "user" (id, name, email, email_verified, role, phone_number, phone_number_verified) values ($1, $2, $3, true, $4, $5, $6)', [
    id, p.name, email, p.role, PHONES[p.key] ?? null, PHONES[p.key] ? false : null,
  ]);
  // A password (credential) account, exactly what Better Auth email/password sign-up creates.
  await auth.query('insert into account (id, account_id, provider_id, user_id, password) values ($1, $2, $3, $4, $5)', [
    `demo-acct-${randomBytes(6).toString('hex')}`, id, 'credential', id, await hashPassword(DEMO_PASSWORD),
  ]);
  const erosId = `ER-${randomBytes(4).readUInt32BE(0).toString(32).toUpperCase().replace(/[ILOU]/g, 'X').padStart(5, '0').slice(-5)}`;
  await upsertOwnProfile(id, { firstName: p.name, dateOfBirth: '1994-06-15', gender: null, orientation: null, relationshipIntention: p.intention, avatarKey: p.avatar }, erosId, {
    terms: 'demo',
    privacy_notice: 'demo',
  });
  return { id, email, erosId };
}

/** Answers every question deterministically (varied by seed), confirms key facts and submits. */
async function assess(userId: string, seed: number) {
  const d = await openDraft(userId, '2.1', 'demo');
  const batch: { key: string; value: string | string[] | null; ms: number }[] = [];
  for (const it of ASSESSMENT_ITEMS) {
    const pick = (n: number, salt: number) => (seed * 7 + it.section * 3 + salt) % n;
    if (it.format === 'MX') {
      for (const [i, r] of rowKeys(it).entries()) batch.push({ key: `${it.id}.${r}`, value: it.options[r === 'attention' ? 2 : it.id === '12.7' ? 0 : pick(it.options.length, i)]!.code, ms: 2200 + i * 40 });
    } else if (it.format === 'MS') batch.push({ key: it.id, value: [it.options[pick(Math.min(6, it.options.length), 1)]!.code], ms: 3100 });
    else if (it.format === 'TXT') continue;
    else if (it.format === 'CONF') batch.push({ key: '15.2.key-facts', value: 'still-accurate', ms: 1500 });
    else batch.push({ key: it.id, value: it.options[pick(Math.min(5, it.options.length), 2)]!.code, ms: 2600 + seed * 90 });
  }
  for (let i = 0; i < batch.length; i += 60) await writeDraft(userId, d.id, toDraftWrite(batch.slice(i, i + 60)));
  const r = await submitAssessment(userId);
  if (!r.ok) throw new Error(`demo assessment for ${userId} did not submit: ${JSON.stringify(r)}`);
}

async function answerConnection(userId: string, sessionId: string) {
  for (let round = 0; round < 3; round++) {
    const qs = (await sessions.questionsFor(userId, sessionId))!.questions.filter((q) => q.required);
    const r = await sessions.saveSessionAnswers(userId, sessionId, qs.map((q) => ({ ref: q.ref, kind: q.kind, value: q.options[0]!.code })));
    if (!r.ok || r.results) break;
  }
  await sessions.confirmAssessment(userId, sessionId);
}

const alex = await person(PEOPLE[0]);
const jamie = await person(PEOPLE[1]);
const riley = await person(PEOPLE[2]);
const sam = await person(PEOPLE[3]);
// ErosShield: Alex, Jamie and Riley are seeded as Passed (dev seed, refused in production). Sam is left unverified on purpose,
// so the whole verification flow can be tried from /shield/verify.
for (const p of [alex, jamie, riley]) await devSeedPassed(p.id);
await savePersonalQuestion(alex.id, toWrite({ format: 'yes_no', text: 'Would you be happy living in a big city?', acceptable: 'yes', importance: 'important', isLimit: false }));
await Promise.all([assess(alex.id, 1), assess(jamie.id, 2), assess(riley.id, 5)]);

const inv = await sessions.createInvite(alex.id, 'Jamie');
if (!inv.ok) throw new Error('invite');
await sessions.acceptInvite(jamie.id, inv.url.split('/i/')[1]!);
await answerConnection(jamie.id, inv.sessionId);
await answerConnection(alex.id, inv.sessionId);
await sessions.requestById(riley.id, alex.erosId);
const spare = await sessions.createInvite(alex.id, 'A friend');

await auth.end();
console.log(`
Demo data ready (local only). Sign in at http://localhost:3000/sign-in with password ${DEMO_PASSWORD}:
  ${alex.email}   admin · map ready with Jamie (unlock + report) · request from Riley · /admin
  ${jamie.email}  map ready with Alex (or phone ${PHONES.jamie})
  ${riley.email}  waiting for Alex to answer a request
  ${sam.email}    new: not yet verified; ErosShield (/shield/verify) comes first, then the assessment
An unused invite link from Alex (try it signed out, or as Sam): ${spare.ok ? spare.url : '(not created)'}
`);
process.exit(0);
