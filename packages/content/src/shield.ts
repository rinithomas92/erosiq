// ErosShield copy: human-written, like every other word in ErosIQ. Content is data: screens import these strings.
// Reference: important documents/erosshield-reference.jpeg. ErosShield is a gate in front of the assessment and nothing more:
// it never touches the questionnaire, the scoring or the reports.

export const SHIELD_NAME = 'ErosShield';
export const SHIELD_TAGLINE = 'An extra layer of security';
export const SHIELD_SUB = 'A multi-layer verification system for real, safer and more trustworthy connections.';

/** Shown wherever badges appear. The owner's exact wording. */
export const BADGE_DISCLAIMER = 'A verified identity does not guarantee someone’s education, employment, intentions or relationship status are truthful.'; // copy-lint-allow: a negated disclaimer the product owner requires verbatim

export const SHIELD_LAYERS = [
  {
    n: 1,
    id: 'contact',
    title: 'Phone and email verification',
    text: 'A one-time code proves you hold the phone and the email. Throw-away email addresses are blocked, and limits on sends and guesses make mass fake sign-ups hard.',
  },
  {
    n: 2,
    id: 'live',
    title: 'Live selfie and liveness check',
    text: 'A short camera check, with a random challenge such as a blink, a head turn or a smile, to see that a real person is present rather than a photo or a recording.',
  },
  {
    n: 3,
    id: 'identity',
    title: 'Identity verification',
    text: 'Optional, or asked for when something needs a closer look: a government ID with an 18+ age check, compared with your live selfie.',
  },
  {
    n: 4,
    id: 'fraud',
    title: 'Fraud detection',
    text: 'Plain, written rules look for suspicious patterns such as rapid sign-ups, reused photos and inconsistent details. A flag only asks a person to take a look. It is never an automatic ban or an accusation.',
  },
  {
    n: 5,
    id: 'video',
    title: 'Verified interaction',
    text: 'Where it is turned on, you can offer a privacy-protected video hello before meeting offline. Saying no is a normal answer. Repeated refusals may bring up a safety reminder, and are not proof of anything.',
  },
  {
    n: 6,
    id: 'safety',
    title: 'Report, block and safety review',
    text: 'Report impersonation, coercion, harassment or suspicious behaviour, and block anyone. Trained reviewers look at every report, and every decision is written to a log that cannot be edited.',
  },
] as const;

export const SHIELD_FLOW = [
  { id: 'register', title: 'ErosIQ registration', text: 'Create your account and tell us your date of birth. ErosIQ is for people 18 and over.' },
  { id: 'contact', title: 'Phone and email verification', text: 'Two one-time codes.' },
  { id: 'live', title: 'Live selfie and age check', text: 'A short camera check. Nothing is recorded or kept.' },
  { id: 'fraud', title: 'Fraud risk screening', text: 'Automatic and rule-based. You will not need to do anything.' },
] as const;

export const SHIELD_OUTCOMES = {
  passed: { title: 'Passed', text: 'You unlock the compatibility assessment.' },
  review: { title: 'Needs review', text: 'A little more verification, or an appeal to a person.' },
} as const;

export const BADGES = [
  { id: 'phone', title: 'Phone Verified', text: 'Phone possession confirmed.' },
  { id: 'live', title: 'Live Person Verified', text: 'Liveness check passed.' },
  { id: 'identity', title: 'Identity Verified', text: 'ID and selfie matched (includes the 18+ age check).' },
] as const;
export type BadgeId = (typeof BADGES)[number]['id'];

/** The three strictness options from the reference image. The tiered option is the one in use. */
export const SHIELD_MODES = {
  mandatory: 'Government ID and selfie mandatory for everyone',
  tiered: 'Tiered verification, with stronger checks when needed',
  premium_only: 'Basic verification for free, full ID verification for premium members',
} as const;

// ---------------------------------------------------------------- the step screens

export const SHIELD_STEPS = {
  contactTitle: 'Confirm your phone and email',
  contactLead: 'We send a one-time code to each. It proves you hold them. It is not a way to sign in, and your password stays the same.',
  phoneLabel: 'Phone number',
  emailLabel: 'Email address',
  codeLabel: 'Enter the 6-digit code',
  codeHelp: 'It works for 5 minutes. You have 3 tries per code.',
  send: 'Send code',
  resend: 'Send a new code',
  verify: 'Check code',
  googleDone: 'Your email was already confirmed by Google, so there is nothing more to do for it.',
  fixedPhone: 'This is the number you signed up with.',
  emailNeeded: 'You signed up with a phone number, so please add an email address we can reach you on. We use it only to send this code and are not saving it to your sign-in.',
  disposable: 'That looks like a throw-away address. Please use an email you use for real.',
  cooldown: 'Please wait a moment before asking for another code.',
  rateLimited: 'That is too many tries for now. Please try again in an hour.',
  wrong: 'That code isn’t right.',
  expired: 'That code has expired. Send a new one.',
  locked: 'Too many wrong tries for that code. Send a new one.',
  sendFailed: 'We couldn’t send the code. Please try again.',
  selfieTitle: 'A quick live selfie',
  selfieLead: 'We check that a real person is present. Follow the instruction on the screen.',
  consentTitle: 'Before we use your camera',
  consentPoints: [
    'The camera runs in your browser for a few seconds. No photo, no video and no frame is uploaded or saved.',
    'Only the result is kept: passed or not, the time, the method and a confidence figure.',
    'We also keep a tiny non-reversible fingerprint of the photo. It cannot be turned back into a picture and is used only to catch a photo being reused on other accounts.',
    'All of it is deleted when you delete your account.',
  ],
  consentCheck: 'I understand and agree to the live selfie check.',
  consentButton: 'Agree and open my camera',
  noCamera: 'I can’t use a camera',
  noCameraNote: 'No problem. A person will look at your account, or you can verify with an ID instead.',
  challenge: { blink: 'Blink twice, slowly.', turn_head: 'Turn your head slowly to one side, then back.', smile: 'Give us a smile.' },
  cameraWaiting: 'Waiting for your camera…',
  cameraDenied: 'We couldn’t open your camera. Check your browser’s permission for this page, or choose “I can’t use a camera”.',
  modelLoading: 'Getting the check ready…',
  doing: 'Hold still and follow the instruction.',
  passedLive: 'Got it. Thank you.',
  failedLive: 'We couldn’t see that clearly. Try again in good light, facing the camera.',
  inconclusiveLive: 'We weren’t sure. Please try once more.',
  idTitle: 'Verify with a government ID',
  idLead: 'Compare a government ID with your live selfie and confirm you are 18 or over. This earns the Identity Verified badge.',
  idConsentPoints: [
    'The ID check is done by a verification provider. ErosIQ never receives, stores or logs a picture of your ID or your face for this.',
    'We keep only the result: verified or not, the time, the method and a confidence figure.',
    'If the check shows you are under 18, your account is removed and no date of birth or ID data is kept.',
  ],
  idConsentCheck: 'I understand and agree to the ID check.',
  idStart: 'Agree and start the ID check',
  idDevNote: 'Practice mode: no ID is read. Choose the result you want to try.',
  idVerified: 'Your identity is verified.',
  idUnreadable: 'We couldn’t read the ID clearly. You can try again.',
  idInconclusive: 'The check wasn’t conclusive. You can try again, or appeal to a person.',
  idMismatch: 'The ID and your selfie didn’t agree. You can try again, or appeal to a person.',
  idDob: 'The date of birth on the ID didn’t agree with the one on your profile. You can try again, or appeal to a person.',
  under18Title: 'We can’t go further',
  under18Text: 'ErosIQ is for people who are 18 or over, so we can’t continue. Your account and what was on it have been removed.',
} as const;

export const SHIELD_STATUS = {
  passedTitle: 'You’re verified',
  passedLead: 'Your compatibility assessment is unlocked.',
  passedCta: 'Start my assessment',
  idOffer: 'Want the Identity Verified badge as well? It is optional.',
  idOfferCta: 'Verify with an ID',
  reviewTitle: 'We’d like to take a closer look',
  reviewLead: 'This is not a rejection and not an accusation. A few checks need a little more, and a person can look at yours.',
  reviewNextId: 'Verify with a government ID',
  reviewNextAppeal: 'Tell us what we should know',
  appealLabel: 'Your note to the reviewer',
  appealHelp: 'A few sentences are enough. Only reviewers read this.',
  appealSend: 'Send appeal',
  appealSent: 'Thank you. A reviewer will look at your account. You don’t need to do anything else.',
  appealTooShort: 'Please write at least a sentence.',
  restrictedTitle: 'Your access is paused',
  restrictedLead: 'A reviewer has paused your account while they look into something. You can contact us from the Privacy page if you think this is a mistake.',
  inProgressTitle: 'Keep going',
  inProgressLead: 'You’re part-way through ErosShield. Pick up where you left off.',
  inProgressCta: 'Continue verification',
} as const;

export const SHIELD_WHO_SEES =
  'Your badges are shown to the other person in a connection. They never see anything behind them: no phone, no email, no ID, no selfie.';

export const PARTNER_PENDING = {
  title: 'Waiting for verification',
  me: 'Finish ErosShield to unlock the assessment for this connection.',
  them: 'The other person hasn’t finished ErosShield yet. Both of you need to before either can start the assessment.',
} as const;

// ---------------------------------------------------------------- report, block, video introduction

export const REPORT_COPY = {
  button: 'Report or block',
  title: 'Report or block',
  lead: 'Tell us if something about this person feels wrong. They are not told who reported them, and nothing happens to anyone automatically: a trained reviewer looks at it.',
  categories: {
    IMPERSONATION: { title: 'Impersonation', text: 'They seem to be pretending to be someone else.' },
    COERCION: { title: 'Coercion', text: 'They are pressuring, threatening or controlling.' },
    HARASSMENT: { title: 'Harassment', text: 'They are being abusive or won’t stop after being asked.' },
    SUSPICIOUS: { title: 'Suspicious behaviour', text: 'Something feels off, such as a request for money.' },
  },
  noteLabel: 'Anything we should know? (optional)',
  send: 'Send report',
  sent: 'Thank you. A reviewer will look at this. The other person is not told.',
  blockTitle: 'Block this person',
  blockText: 'Ends this connection and stops them from contacting you on ErosIQ. They are not told you blocked them.',
  blockButton: 'Block',
  blocked: 'Blocked. This connection has ended.',
  rateLimited: 'You have sent several reports today. Please try again tomorrow.',
  urgent: 'If you are in danger, contact your local emergency number first.',
} as const;

export const INTRO_COPY = {
  title: 'Verified video hello',
  lead: 'Before you meet offline, you can offer a short, privacy-protected video hello. It is optional for both of you.',
  request: 'Offer a video hello',
  pending: 'You’ve offered a video hello. Waiting for their answer.',
  incoming: 'They’ve offered a short video hello before you meet.',
  accept: 'Accept',
  decline: 'No, thanks',
  accepted: 'Accepted. The call itself isn’t switched on yet, so nothing starts.',
  declined: 'Declined.',
  notProof: 'A refusal is not proof of anything. There are many ordinary reasons to say no.',
  reminderTitle: 'A gentle safety reminder',
  reminderText: 'A few video hellos haven’t happened. That’s fine and says nothing about anyone. If you’re planning to meet, choose a public place, tell a friend where you’ll be, and trust your instincts.',
} as const;

// ---------------------------------------------------------------- reviewers

/** Plain words for a rule code, for the reviewer and for the person's own status. */
export const RISK_RULE_LABELS: Record<string, string> = {
  SIGNUP_VELOCITY_IP: 'Several sign-ups from the same network in a day',
  SIGNUP_VELOCITY_DEVICE: 'Several sign-ups from the same browser in a day',
  DISPOSABLE_EMAIL: 'Throw-away email address',
  DUPLICATE_SELFIE: 'A photo like this was used on another account',
  REPEATED_OTP_FAILURES: 'Many wrong codes',
  DOB_MISMATCH: 'Date of birth on the ID differs from the profile',
  REPORTED_BEFORE: 'Has been reported before',
  FLAGGED_IDENTIFIER: 'Phone or email matches a record kept after an earlier report',
  NO_CAMERA: 'Could not use a camera',
  LIVENESS_FAILED_OR_INCONCLUSIVE: 'Live selfie check failed or was unclear several times',
  APPEAL_SUBMITTED: 'The person sent an appeal',
  IMPERSONATION: 'Reported: impersonation',
  COERCION: 'Reported: coercion',
  HARASSMENT: 'Reported: harassment',
  SUSPICIOUS: 'Reported: suspicious behaviour',
  RISK_SCORE: 'Risk rules added up past the review line',
  REPORT_AGAINST_USER: 'A report was made about them',
  REVIEWER_REQUEST: 'A reviewer asked for more verification',
  POLICY_MANDATORY: 'Policy: ID for everyone',
};

export const CASE_SOURCES: Record<string, string> = {
  RISK: 'Fraud screening',
  REPORT: 'User report',
  LIVENESS: 'Live selfie',
  APPEAL: 'Appeal',
  ID: 'ID check',
  MANUAL: 'Manual',
};
