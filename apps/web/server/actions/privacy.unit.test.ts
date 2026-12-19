// The privacy rule in code (technical architecture - mvp.md, "API surface"): no action returns another
// participant's responses, priorities, boundary declarations, custom or section 17 answers, or any
// directional score. Every Server Action's result type is checked here at compile time, and a runtime
// sample is checked too. Add each new action to ACTIONS.
import { describe, expect, it, vi } from 'vitest';
import type { SaveProfileResult } from './profile';
import type { SaveAnswersResult, StartAssessmentResult, SubmitAssessmentResult } from './assessment';
import type { ArchiveCustomQuestionResult, SaveCustomQuestionResult } from './custom-questions';
import type {
  AcceptInviteResult,
  CreateInviteResult,
  InviteLinkResult,
  RequestConnectionResult,
  SaveSessionAnswersResult,
  SimpleResult,
} from './sessions';
import type { BillStatusResult, CreatePaymentOrderResult, HalfBackResult, MockPayResult, NudgeActionResult, TestPaymentResult } from './payments';
import type { AccountCheckResult } from './auth';
import type { AccountActionResult } from './account';
import type {
  AppealActionResult,
  BlockActionResult,
  ChallengeResult,
  CheckIdResult,
  IntroAnswerResult,
  IntroRequestResult,
  LivenessActionResult,
  ReportActionResult,
  ReviewActionResult,
  SendCodeResult,
  SimpleShieldResult,
  VerifyCodeResult,
} from './shield';

/** Field names that must never appear in any action payload. */
const FORBIDDEN = [
  'answers', 'responses', 'value', 'priorities', 'boundaries', 'boundaryDeclarations', 'customAnswers',
  'section17', 'engineResult', 'directions', 'O', 'seO', 'facets', 'dateOfBirth', 'orientation', 'email',
] as const;
type Forbidden = (typeof FORBIDDEN)[number];

/** Recursively true when T (or anything inside it) has a forbidden key. */
type HasForbidden<T> = T extends readonly (infer U)[]
  ? HasForbidden<U>
  : T extends object
    ? Extract<keyof T, Forbidden> extends never
      ? true extends { [K in keyof T]: HasForbidden<T[K]> }[keyof T]
        ? true
        : false
      : true
    : false;
type AssertClean<T> = HasForbidden<T> extends true ? ['forbidden field in an action result', T] : true;

// Compile-time: a forbidden key in any action's result type fails typecheck.
const ACTIONS: {
  saveProfile: AssertClean<SaveProfileResult>;
  saveAnswers: AssertClean<SaveAnswersResult>;
  startAssessment: AssertClean<StartAssessmentResult>;
  submitAssessment: AssertClean<SubmitAssessmentResult>;
  saveCustomQuestion: AssertClean<SaveCustomQuestionResult>;
  archiveCustomQuestion: AssertClean<ArchiveCustomQuestionResult>;
  createInvite: AssertClean<CreateInviteResult>;
  getInviteLink: AssertClean<InviteLinkResult>;
  requestConnection: AssertClean<RequestConnectionResult>;
  acceptInvite: AssertClean<AcceptInviteResult>;
  sessionSimple: AssertClean<SimpleResult>;
  saveSessionAnswers: AssertClean<SaveSessionAnswersResult>;
  createPaymentOrder: AssertClean<CreatePaymentOrderResult>;
  payWithTestMode: AssertClean<TestPaymentResult>;
  payWithMock: AssertClean<MockPayResult>;
  getBillStatus: AssertClean<BillStatusResult>;
  nudgePartner: AssertClean<NudgeActionResult>;
  getHalfBack: AssertClean<HalfBackResult>;
  checkAccount: AssertClean<AccountCheckResult>;
  account: AssertClean<AccountActionResult>;
  // ErosShield: results carry only the caller's own outcome; nothing about who reported whom.
  shieldSendCode: AssertClean<SendCodeResult>;
  shieldVerifyCode: AssertClean<VerifyCodeResult>;
  shieldSimple: AssertClean<SimpleShieldResult>;
  shieldChallenge: AssertClean<ChallengeResult>;
  shieldLiveness: AssertClean<LivenessActionResult>;
  shieldId: AssertClean<CheckIdResult>;
  shieldAppeal: AssertClean<AppealActionResult>;
  shieldReport: AssertClean<ReportActionResult>;
  shieldBlock: AssertClean<BlockActionResult>;
  shieldReview: AssertClean<ReviewActionResult>;
  shieldIntroRequest: AssertClean<IntroRequestResult>;
  shieldIntroAnswer: AssertClean<IntroAnswerResult>;
} = {
  saveProfile: true,
  saveAnswers: true,
  startAssessment: true,
  submitAssessment: true,
  saveCustomQuestion: true,
  archiveCustomQuestion: true,
  createInvite: true,
  getInviteLink: true,
  requestConnection: true,
  acceptInvite: true,
  sessionSimple: true,
  saveSessionAnswers: true,
  createPaymentOrder: true,
  payWithTestMode: true,
  payWithMock: true,
  getBillStatus: true,
  nudgePartner: true,
  getHalfBack: true,
  checkAccount: true,
  account: true,
  shieldSendCode: true,
  shieldVerifyCode: true,
  shieldSimple: true,
  shieldChallenge: true,
  shieldLiveness: true,
  shieldId: true,
  shieldAppeal: true,
  shieldReport: true,
  shieldBlock: true,
  shieldReview: true,
  shieldIntroRequest: true,
  shieldIntroAnswer: true,
};

vi.mock('server-only', () => ({}));
vi.mock('@/server/auth/session', () => ({ getCurrentUser: async () => null }));

function keysDeep(o: unknown, out = new Set<string>()): Set<string> {
  if (o && typeof o === 'object') {
    for (const [k, v] of Object.entries(o)) {
      out.add(k);
      keysDeep(v, out);
    }
  }
  return out;
}

describe('action payload privacy', () => {
  it('every registered action result type is free of forbidden fields', () => {
    expect(Object.values(ACTIONS).every((v) => v === true)).toBe(true);
  });

  it('signed-out assessment actions return no forbidden field at runtime', async () => {
    const a = await import('./assessment');
    const c = await import('./custom-questions');
    const results = [
      await a.saveAnswers({ versionId: '00000000-0000-4000-8000-000000000000', answers: [{ key: '1.1', value: 'agree' }] }),
      await a.startAssessment(),
      await a.submitAssessment(),
      await c.saveCustomQuestion({ question: { format: 'free_text', text: 'Anything else?' } }),
      await c.archiveCustomQuestion({ lineageId: '00000000-0000-4000-8000-000000000000' }),
    ];
    for (const r of results) for (const k of keysDeep(r)) expect(FORBIDDEN as readonly string[]).not.toContain(k);
  });

  it('saveProfile returns no forbidden field at runtime', async () => {
    const { saveProfile } = await import('./profile');
    const r = await saveProfile({ firstName: 'Alex', day: 1, month: 1, year: 1990, gender: null, orientation: null, intention: null, avatarKey: 'avatar-01' });
    for (const k of keysDeep(r)) expect(FORBIDDEN as readonly string[]).not.toContain(k);
  });
});
