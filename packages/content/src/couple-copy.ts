// Copy library v2 for the couple report (docs/plans/couple-report-v2.md, Prompt 1 "Copy library v2").
// One versioned file. Human-written, plain words, short sentences, differences stated as differences.
//
//  * Names, never "A" or "B": slots {a} and {b} are the two people; {x} and {y} name whoever a line is about.
//  * Every directional line has a mirror, because the same line is filled for either direction with {x} and {y}.
//  * t() throws on a missing key or an unfilled slot, so a gap fails loudly instead of rendering blank.
//  * The banned words for report and payment copy live in packages/content/test/couple-copy.test.ts, which
//    fails the build on any of them. Scores are written "68 out of 100".
import { DIMENSIONS } from './product';
import reportV5 from '../copy/en/report-v5.json' with { type: 'json' };

export const COUPLE_COPY_LIBRARY_VERSION = 'couple-copy-2.0.0';

const AREAS = ['INT', 'PSY', 'AFF', 'CON', 'VAL', 'SPI'] as const;
const STATES = ['IN_SYNC', 'CLOSE', 'DIFFERENT', 'FAR', 'NOT_ENOUGH'] as const;
type Area = (typeof AREAS)[number];

const SHORT: Record<Area | 'PN', string> = { INT: 'Ideas', PSY: 'Emotions', AFF: 'Affection', CON: 'Conflict', VAL: 'Values', SPI: 'Spirit', PN: 'Wants' };
const SCOPE: Record<Area | 'PN', string> = {
  INT: 'How you each like to talk and think together: depth, curiosity, debate and shared interests.',
  PSY: 'How you each show up emotionally: openness, support and how often you like to be in touch.',
  AFF: 'Affection given and wanted, closeness, exclusivity and how you talk about intimacy.',
  CON: 'How each of you acts in a disagreement, and how you find your way back afterwards.',
  VAL: 'Children, money, family, home, roles and the shape of everyday life.',
  SPI: 'How much faith or spirituality shapes daily life, and what you expect of each other.',
  PN: 'The specific qualities each of you said you are looking for in a partner.',
};
const SCENE_NOUN: Record<Area | 'PN', string> = {
  INT: 'speech bubbles above them',
  PSY: 'soft ripples between them',
  AFF: 'two small leaves leaning together',
  CON: 'two lines that cross and loosen',
  VAL: 'a small house and a signpost',
  SPI: 'a sun with gentle rays',
  PN: 'a short checklist',
};
const SCENE_STATE: Record<(typeof STATES)[number], string> = {
  IN_SYNC: 'Two figures stand close on one shared path.',
  CLOSE: 'Two figures walk on paths that run side by side and meet.',
  DIFFERENT: 'Two figures walk on paths that bend apart and may meet later.',
  FAR: 'Two figures stand far apart on separate paths.',
  NOT_ENOUGH: 'Two faint figures, drawn lightly because we need more answers.',
};

const RAW: Record<string, string> = {
  // ---------------------------------------------------------------- shell
  'COVER.TITLE': '{a} & {b}',
  'COVER.SUB': 'Your Story Together',
  'COVER.NOTE': 'A report for the two of you. Your own answers stay yours.',
  'COVER.DATE': 'Written on {date}',
  'COVER.SESSION': 'Session {id}',
  'TAB.TOGETHER': 'Together',
  'TAB.PRIVATE': 'Just for you',
  'TAB.PRIVATE.LOCK': 'Only you can see this',
  'TAB.TOGETHER.NOTE': 'You both read this part. It is the same for each of you.',
  'NAV.CHAPTERS': 'Chapters',
  'NAV.PROGRESS': 'Chapter {n} of {total}',
  'FOLD.SHOW': 'Show the numbers',
  'FOLD.HIDE': 'Hide the numbers',
  'FOLD.METHOD.SHOW': 'Show how we worked it out',
  'FOLD.METHOD.HIDE': 'Hide how we worked it out',
  'DOWNLOAD.TOGETHER': 'Download our report (PDF)',
  'DOWNLOAD.PRIVATE': 'Download my private pages',
  'DOWNLOAD.HELP': 'Your browser saves the file to your device.',

  // ---------------------------------------------------------------- chapters
  'CH.1.TITLE': 'The big picture',
  'CH.1.GLANCE': 'Your score is {score} out of 100.',
  'CH.2.TITLE': 'How to read this',
  'CH.2.GLANCE': 'Four quick ideas make every picture easy to read.',
  'CH.3.TITLE': 'Your six areas',
  'CH.3.GLANCE': 'Each petal is one area. The two halves are the two directions.',
  'CH.4.TITLE': 'Where you two click',
  'CH.4.GLANCE': 'These are the places where your answers line up most.',
  'CH.5.TITLE': 'Where you are different',
  'CH.5.GLANCE': 'These are good to know. A difference is not a fault.',
  'CH.6.TITLE': 'Area by area',
  'CH.6.GLANCE': 'One short look at each area, from the closest to the furthest apart.',
  'CH.7.TITLE': 'What you each look for',
  'CH.7.GLANCE': 'How well each of you fits the qualities the other named.',
  'CH.8.TITLE': 'The balance between you',
  'CH.8.GLANCE': 'Is it even? This shows how the two directions compare.',
  'CH.9.TITLE': 'How sure we are',
  'CH.9.GLANCE': 'More answers mean a firmer picture.',

  // ---------------------------------------------------------------- chapter 1: the big picture
  'BIG.BAND.STRONG': 'Your answers line up more closely than most randomly paired people. A typical pair scores 50. This describes how your answers line up today.',
  'BIG.BAND.MODERATE': 'You are close to a typical pair, who score 50. You line up well in some areas and differ in others, which is common.',
  'BIG.BAND.SOME': 'Your answers differ more than most randomly paired people. A typical pair scores 50. That is not a verdict. It shows where talking could help most.',
  'BIG.BAND.RANGE': 'Your score sits between two bands, so we show both. A typical pair scores 50.',
  'BIG.BAND.BAND_ONLY': 'We need a few more answers before we put a number here. A typical pair scores 50.',
  'BIG.RANGE': 'Somewhere between {lo} and {hi}',
  'BIG.RANGE.HELD': 'Held at {hi} by a non-negotiable',
  'BIG.ARROW.AB': 'How well {b} fits what {a} wants',
  'BIG.ARROW.BA': 'How well {a} fits what {b} wants',
  'BIG.AVERAGE': '{score} is the average of the two arrows: {ab} and {ba}.',
  'BIG.AVERAGE.CAPPED': 'Your score is limited by a non-negotiable, so it is lower than the average of the two arrows.',
  'BIG.CAPPED': 'Limited by a non-negotiable',
  'BIG.SIGNATURE': 'Your clearest common ground is in {x} and {y}.',
  'BIG.SIGNATURE.GROWTH': 'The area to understand best is {x}.',
  'BIG.SIGNATURE.NONE': 'Your common ground is still taking shape. A few more answers would sharpen it.',
  'BIG.CONSIDERATION': 'A consideration exists in {areas}. It sits outside the score. Only the person who raised it sees what it is.',
  'BIG.NUMBERS.HELP': 'Both arrows, with their likely ranges, are listed below.',

  // ---------------------------------------------------------------- chapter 2: how to read this
  'HOW.1.TITLE': '50 is a typical couple',
  'HOW.1.BODY': 'We compared your answers with many pairs. A typical pair scores 50. Higher means more lines up. Lower means more differs.',
  'HOW.2.TITLE': 'The shaded range',
  'HOW.2.BODY': 'Every score has a shaded range. The true score sits somewhere inside it. A wide range means fewer answers.',
  'HOW.3.TITLE': 'Signal bars',
  'HOW.3.BODY': 'Three bars mean a firm picture. One bar means an early read. The bars show how many answers sit behind a score.',
  'HOW.4.TITLE': 'A picture of today',
  'HOW.4.BODY': 'This describes how your answers line up now. It is not a forecast. People change and so do answers.',

  'GAUGE.TICK': '50 = typical couple',
  'AXIS.LESS': 'Matters less',
  'AXIS.MORE': 'Matters more',
  'AXIS.BETTER': 'Better met',
  'AXIS.LESSMET': 'Less met',
  'BAND.ONLY': 'band only',
  // ---------------------------------------------------------------- bands, signal, gate
  'GATE.NUMBER': 'We need a few more answers before we put a number here.',
  'GATE.AREA': 'We need a few more answers in this area before we put a number here.',
  'GATE.NOT_ENOUGH': 'Not enough answers in this area to say much yet.',
  'SIGNAL.High.LABEL': 'Quite sure',
  'SIGNAL.Medium.LABEL': 'Fairly sure',
  'SIGNAL.Low.LABEL': 'Early read',
  'SIGNAL.NONE.LABEL': 'Not enough answers',
  'SIGNAL.ALT': 'How sure we are: {label}',
  'FIT.ALIGNED.LABEL': 'In sync',
  'FIT.CLOSE.LABEL': 'Close',
  'FIT.DIFFERENT.LABEL': 'Different',
  'FIT.FAR.LABEL': 'Far apart',
  'FIT.ALIGNED.SHARED': '{a} and {b} described this in much the same way.',
  'FIT.CLOSE.SHARED': '{a} and {b} are mostly alike here, with a little difference.',
  'FIT.DIFFERENT.SHARED': '{a} and {b} described this differently.',
  'FIT.FAR.SHARED': '{a} and {b} described this very differently. Neither is wrong.',
  'FIT.ALT': '{facet}: {label}',

  // ---------------------------------------------------------------- chapter 3: six areas
  'FLOWER.HALF.AB': '{b} fits {a}',
  'FLOWER.HALF.BA': '{a} fits {b}',
  'FLOWER.ALT': 'A flower with six petals, one for each area. Each petal has two halves for the two directions.',
  'AREAS.UNDERSTAND': 'Each petal is an area of your life together. The left half shows how well {b} fits what {a} wants. The right half shows the reverse. Longer means a closer fit.',

  // ---------------------------------------------------------------- mutuality
  'MUTUAL.EVEN.LABEL': 'Even both ways',
  'MUTUAL.LEANS.LABEL': 'Leans to {x}’s side',
  'MUTUAL.LEANS_CLEARLY.LABEL': 'Leans clearly to {x}’s side',
  'MUTUAL.EVEN.LINE': '{a} and {b} fit what the other wants about equally here.',
  'MUTUAL.LEANS.LINE': 'What {x} wants is met a little more than what {y} wants here.',
  'MUTUAL.LEANS_CLEARLY.LINE': 'What {x} wants is met clearly more than what {y} wants here.',

  // ---------------------------------------------------------------- chapters 4 and 5
  'STRENGTH.TITLE': 'You both described {facet} in much the same way.',
  'STRENGTH.BRING': '{x} brings {facet} as a clear strength.',
  'STRENGTH.EMPTY': 'We need a few more answers to name your closest places yet.',
  'DIFF.CLOSE.TITLE': '{facet}: a little different.',
  'DIFF.DIFFERENT.TITLE': '{facet}: described differently.',
  'DIFF.FAR.TITLE': '{facet}: described very differently.',
  'DIFF.GOOD': 'Good to know. Two people can differ here and still do well.',
  'DIFF.EMPTY': 'No big differences stand out in the shared answers.',
  'DIFF.LEANS': 'In {area}, {x}’s wants are met more than {y}’s. Worth a talk.',

  // ---------------------------------------------------------------- chapter 6: area by area
  'AREA.SPLIT.ALT': '{area}: {a} to {b} is {ab}, {b} to {a} is {ba}, together {together}.',
  'AREA.ORDER.NOTE': 'Areas are listed from the highest shared score down.',
  'AREA.MET.LABEL': 'How much of what {x} looks for is met',
  'AREA.BRINGS.LABEL': 'What {x} brings',
  'AREA.PATTERNS.LABEL': 'Patterns you share',
  'AREA.NOPATTERNS': 'No shared patterns stand out here.',
  'AREA.CONSIDERATION': 'A consideration exists in this area.',

  // ---------------------------------------------------------------- aggregates and tiers (both directions)
  'AGG.MOST.NAMED': 'Most of what {x} looks for here is met.',
  'AGG.SOME.NAMED': 'Some of what {x} looks for here is met.',
  'AGG.FEW.NAMED': 'Few of the things {x} looks for here are met yet.',
  'LEV.STRENGTH.NAMED': '{x} brings {facet} as a clear strength.',
  'LEV.TYPICAL.NAMED': '{x} brings {facet} at a typical level.',

  // ---------------------------------------------------------------- chapter 7: partner needs
  'PN.AB': 'How well {b} fits the qualities {a} named',
  'PN.BA': 'How well {a} fits the qualities {b} named',
  'PN.UNDERSTAND': 'Each of you named qualities you look for in a partner. These two scores show how well the other person fits them. The qualities themselves stay private.',
  'PN.RING.ALT': '{label}: {score} out of 100',

  // ---------------------------------------------------------------- chapter 8: balance
  'BAL.BALANCED': 'Balanced. You each fit what the other wants about equally.',
  'BAL.SOMEWHAT': 'Somewhat uneven. What {x} wants is met more than what {y} wants.',
  'BAL.NOTABLY': 'Notably uneven. What {x} wants is met much more than what {y} wants.',
  'BAL.GAP': 'The gap is {points} points.',
  'BAL.SPLIT.STANDARDS': 'The gap mostly reflects how specific each of your preferences is, not how well you fit each other.',
  'BAL.SPLIT.FIT': 'The gap mostly reflects how specifically you each fit the other.',
  'BAL.SPLIT.BOTH': 'The gap comes partly from how specific your preferences are and partly from how you fit each other.',
  'BAL.SEESAW.ALT': 'A seesaw. The side that is better met sits lower.',
  'BAL.UNDERSTAND': 'This compares the two arrows from chapter 1. A gap does not mean either of you is a poor fit.',

  // ---------------------------------------------------------------- chapter 9: how sure, how it was built
  'SURE.UNDERSTAND': 'Each area rests on a different number of answers. Where we have fewer, the range is wider or we show a band only.',
  'SURE.AREA': '{area}: {label}',
  'METHOD.LEAD': 'How the score was worked out',
  'METHOD.BUILD': 'Start from a typical pair at 50. Each area then moves the picture up or down. The blocks show where each area sits against 50.',
  'METHOD.VERSIONS': 'Written with scoring {scoring}, questions {questionnaire}, norms {norms}, template {template}.',
  'METHOD.NOTE.RANGE': 'A likely range is where the true score probably sits. We round it outward.',
  'METHOD.NOTE.GATE': 'When a score is not precise enough, we show a band instead of a number.',
  'METHOD.NOTE.TYPICAL': '50 is a typical pair of ErosIQ users. It is an index out of 100.',
  'BLOCKS.ALT': 'Blocks showing how each area sits against 50, the typical pair.',

  // ---------------------------------------------------------------- notices
  'NOTICE.PREDICTION': 'ErosIQ describes how two sets of answers line up on the day they were given. It cannot tell you how a relationship goes.',
  'NOTICE.PRIVATE': 'Your private pages are for you alone. Your partner cannot open them.',
  'NOTICE.PDF': 'This file was made for {a} and {b}.',

  // ---------------------------------------------------------------- just for you
  'PRIV.INTRO': 'Only you can see this tab. Your partner cannot open it.',
  'PRIV.PRIORITIES.TITLE': 'Your priorities',
  'PRIV.PRIORITIES.GLANCE': 'The areas that matter most to you, and how well each is met.',
  'PRIV.PRIORITIES.EMPTY': 'We need a few more answers to place your priorities.',
  'PRIV.PRIORITIES.UNDERSTAND': 'Each area sits by how much it matters to you and how well it is met. Your partner never sees this map.',
  'PRIV.MUSTHAVES.TITLE': 'Your must-haves',
  'PRIV.MUSTHAVES.GLANCE': 'The qualities you named, and whether your answers show them.',
  'PRIV.MUSTHAVES.EMPTY': 'You did not rate any qualities, so there is nothing to check here.',
  'PRIV.MUSTHAVES.COUNT': '{n} of your {total} qualities are met.',
  'PRIV.MUSTHAVES.CUSTOM': 'Your own questions: {n} of {total} were answered the way you hoped.',
  'PRIV.BOUNDARIES.TITLE': 'Your boundaries',
  'PRIV.BOUNDARIES.GLANCE': 'What you marked as a limit, and where things stand.',
  'PRIV.BOUNDARIES.EMPTY': 'You did not mark any limits, so there is nothing to show here.',
  'PRIV.BOUNDARIES.UNDERSTAND': 'Your partner only learns that a consideration exists in an area. They never see what you marked.',
  'PRIV.SELECT.TITLE': 'How specific your preferences are',
  'PRIV.SELECT.GLANCE': 'How narrow or wide your list of wants is.',
  'PRIV.SELECT.EMPTY': 'This appears once we have enough profiles to compare with.',
  'PRIV.SELECT.LINE': 'Your wants are more specific than those of {n} out of 100 people who use ErosIQ.',
  'PRIV.TABLE.TITLE': 'Every small piece, for your direction',
  'PRIV.TABLE.HELP': 'Points show how far each piece moves the area from a typical pair.',
  'PRIV.TABLE.POINTS': 'points',
  'PRIV.TABLE.ROOM': 'room to grow {n}',
  'PRIV.TABLE.BRINGS': 'What {x} brings (combined)',
  'PRIV.TABLE.LESS': 'Level pieces that sit lower for you',
  'PRIV.TABLE.LESS.LINE': 'You described {facet} as less developed for now.',
  'PRIV.LOOP.TITLE': 'A pattern worth knowing',
  'STATE.CLEAR': 'Clear',
  'STATE.DISCUSS': 'Discuss',
  'STATE.SOFT': 'Soft consideration',
  'STATE.HARD': 'Hard conflict',
  'STATE.MET': 'Met',
  'STATE.PARTLY': 'Partly met',
  'STATE.NOT_MET': 'Not met',
  'STATE.NO_EVIDENCE': 'Not enough evidence',
  'QUAD.HIGH_HIGH': 'Strong where it matters most to you',
  'QUAD.HIGH_LOW': 'Matters to you, worth understanding',
  'QUAD.LOW_HIGH': 'A bonus',
  'QUAD.LOW_LOW': 'Lower stakes for you',
  // Needs review: placeholder wording only. No helpline names or numbers until verified ones are added.
  'SAFETY.NOTE.TITLE': 'Healthy relationships',
  'SAFETY.NOTE': '[Needs review] Placeholder note about healthy relationships. Final wording and verified support details to be added before launch.',

  // ---------------------------------------------------------------- pattern loops
  'LOOP.pursue_withdraw.TITLE': 'Push and step back',
  'LOOP.pursue_withdraw.LEAD': 'It can run either way between {a} and {b}.',
  'LOOP.pursue_withdraw.1': 'One of you wants to talk it out now',
  'LOOP.pursue_withdraw.2': 'The other feels crowded and goes quiet',
  'LOOP.pursue_withdraw.3': 'The first feels shut out and pushes harder',
  'LOOP.pursue_withdraw.4': 'The other steps back further',
  'LOOP.attachment.TITLE': 'Reassurance and distance',
  'LOOP.attachment.LEAD': 'It can run either way between {a} and {b}.',
  'LOOP.attachment.1': 'One of you wants more reassurance',
  'LOOP.attachment.2': 'The other feels pressed and pulls back',
  'LOOP.attachment.3': 'The first feels less sure and asks again',
  'LOOP.attachment.4': 'The other pulls back a little more',
  'LOOP.support.TITLE': 'What you need and what you get',
  'LOOP.support.LEAD': 'This is from your side, with {b}.',
  'LOOP.support.1': 'You are upset and need a certain kind of support',
  'LOOP.support.2': '{b} offers support in their own way',
  'LOOP.support.3': 'It is not quite what you needed',
  'LOOP.support.4': 'You ask more clearly and {b} tries harder in their way',
  'LOOP.closeness.TITLE': 'Closeness and space',
  'LOOP.closeness.LEAD': 'This is from your side, with {b}.',
  'LOOP.closeness.1': 'One of you reaches for more closeness',
  'LOOP.closeness.2': 'The other feels they need some space',
  'LOOP.closeness.3': 'The first reaches out again',
  'LOOP.closeness.4': 'The other takes a little more space',

  // ---------------------------------------------------------------- payment: one bill per session
  'PAY.MAP.TITLE': 'Your couple report · {price} for both of you',
  'PAY.MAP.BODY': 'One report you read together, plus a private tab only you can see.',
  'PAY.MAP.CTA': 'Unlock our report',
  'PAY.MAP.THUMBS': 'A look inside',
  'PAY.CHOOSE.TITLE': 'How would you like to pay?',
  'PAY.CHOOSE.SPLIT.TITLE': 'Split it',
  'PAY.CHOOSE.SPLIT.BODY': '{half} each. You pay now, {partner} pays their half.',
  'PAY.CHOOSE.COVER.TITLE': 'I’ll cover it',
  'PAY.CHOOSE.COVER.BODY': '{price}. Opens for both of you right away.',
  'PAY.CHOOSE.NOTE': 'One report you read together, plus a private tab only you can see.',
  'PAY.CONFIRMING': 'Confirming your payment…',
  'PAY.CONFIRMING.BODY': 'This usually takes a few seconds. You can leave this page. Nothing is charged twice.',
  'PAY.CONFIRMING.SLOW': 'This is taking a little longer than usual. You can leave this page. Your bill updates as soon as the payment arrives.',
  'PAY.WAIT.TITLE': 'Your half is paid. Waiting for {partner}',
  'PAY.WAIT.BODY': 'The report opens when {partner} pays theirs.',
  'PAY.WAIT.REST': 'Pay the rest ({amount})',
  'PAY.WAIT.NUDGE': 'Remind {partner}',
  'PAY.WAIT.NUDGE.SENT': 'Nudge sent.',
  'PAY.WAIT.NUDGE.NEXT': 'You can send another one after {when}.',
  'PAY.WAIT.NUDGE.LIMIT': 'You have sent both nudges for this report.',
  'PAY.WAIT.BACK': 'Get my half back',
  'PAY.WAIT.BACK.NOTE': 'Your half has been in for a week. You can take it back, or keep waiting.',
  'PAY.WAIT.BACK.DONE': 'Your half is on its way back. The bill starts again from the beginning.',
  'PAY.HALF.NEEDED': '{partner} paid their half of your couple report.',
  'PAY.HALF.PAY': 'Pay my half · {amount}',
  'PAY.HALF.LATER': 'Not now',
  'PAY.PILL.ALT': '{a}: {sa}. {b}: {sb}.',
  'PAY.PILL.PAID': 'half paid',
  'PAY.PILL.OPEN': 'half to come',
  'PAY.READ': 'Read our report',
  'PAY.FAILED.TITLE': 'That didn’t go through.',
  'PAY.FAILED.BODY': 'Nothing changed on your bill.',
  'PAY.FAILED.REFUND': 'If any money left your account, it is refunded automatically.',
  'PAY.RETRY': 'Try again',
  'PAY.BACK': 'Back to our results',

  // ---------------------------------------------------------------- states, empty, errors
  'EMPTY.TITLE': 'Nothing here yet',
  'EMPTY.BODY': 'This part fills in as more answers come in.',
  'BUILDING.TITLE': 'Building your report',
  'BUILDING.BOTH': 'Both halves are in.',
  'BUILDING.GIFT': '{x} unlocked this for you both.',
  'BUILDING.WAIT': 'This takes under a minute. You can stay on this page.',
  'LOCKED.TITLE': 'Your report is not open yet',
  'LOCKED.BODY': 'It opens for both of you as soon as the bill is paid.',
};

for (const a of AREAS) {
  RAW[`AREA.${a}.NAME`] = DIMENSIONS.find((d) => d.key === a)!.name;
  RAW[`AREA.${a}.SHORT`] = SHORT[a];
  RAW[`AREA.${a}.SCOPE`] = SCOPE[a];
}
// Facet names are shared with the free result (one wording everywhere).
for (const [f, name] of Object.entries(reportV5.facetName as Record<string, string>)) RAW[`FACET.${f}.NAME`] = name;

RAW['AREA.PN.NAME'] = 'What you each look for';
RAW['AREA.PN.SHORT'] = SHORT.PN;
RAW['AREA.PN.SCOPE'] = SCOPE.PN;

// Illustration alt text, keyed ILLUS.{area}.{state}.ALT.
for (const a of [...AREAS, 'PN'] as const) {
  for (const s of STATES) RAW[`ILLUS.${a}.${s}.ALT`] = `${SCENE_STATE[s]} Shown with ${SCENE_NOUN[a]}, for ${SHORT[a].toLowerCase()}.`;
}
for (const k of ['COVER', 'EMPTY', 'HOW.1', 'HOW.2', 'HOW.3', 'HOW.4'] as const) {
  RAW[`ILLUS.${k}.ALT`] = {
    COVER: 'Two simple figures side by side, joined by a soft arc.',
    EMPTY: 'A plain, quiet shape waiting to be filled in.',
    'HOW.1': 'A scale from 0 to 100 with a tick at 50, marked as a typical couple.',
    'HOW.2': 'A bar with a shaded stretch around a marker, showing a range.',
    'HOW.3': 'Three upright bars of rising height, some filled and some empty.',
    'HOW.4': 'A single snapshot frame, a picture of one day.',
  }[k];
}

export type CoupleCopyKey = string;

/** Every key in the library, for the lint test. */
export const COUPLE_COPY: Readonly<Record<string, string>> = RAW;

const SLOT = /\{([A-Za-z]\w*)\}/g;

/** Slot names a key needs. */
export function slotsOf(key: string): string[] {
  const s = RAW[key];
  if (s === undefined) return [];
  return [...new Set([...s.matchAll(SLOT)].map((m) => m[1]!))];
}

/** Fills a key. A missing key, a missing slot or a non-printable value throws; it never renders blank. */
export function t(key: string, vars: Record<string, string | number> = {}): string {
  const s = RAW[key];
  if (s === undefined) throw new Error(`couple copy: missing key ${key}`);
  return s.replace(SLOT, (_m, k: string) => {
    const v = vars[k];
    if (v === undefined || v === null || (typeof v === 'number' && !Number.isFinite(v))) throw new Error(`couple copy: slot {${k}} not filled for ${key}`);
    const out = String(v);
    if (out === '' || out === 'NaN' || out === 'undefined' || out === 'null') throw new Error(`couple copy: bad value for {${k}} in ${key}`);
    return out;
  });
}
