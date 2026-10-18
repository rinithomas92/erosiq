# Proposals for product-owner review (D-006)

Each proposal is drawn from the item bank's own wording
(`../important documents/ErosIQ_Questionnaire_v2.1_item_bank.csv`) and Math v4. **§1 and §2 were answered
on 18 Oct 2026 and are implemented in scoring 4.1.0** (`docs/decisions.md` D-048, D-049). §3 is open:
nothing in it is implemented.

Already decided (D-006 answer, 18 Oct 2026): **Depth items are optional.** Skipping one lowers coverage
and confidence, never the score (consistent with D-028 and D-029).

## 1. Branch triggers

The CSV marks five base items as `Branched` but says what triggers only two of them (10.4 and 10.5:
"activated by 17.3"). Math v4 treats a branch that was not shown as **missing for both people** on any
facet that needs both answers, which lowers that dimension's coverage (special codes table).

| Item | Wording (item bank) | Proposed trigger | Why | Alternative | Status |
| --- | --- | --- | --- | --- | --- |
| **9.11** | "In future, I expect a parent or relative to live with me or depend on me" | **Always ask** (treat as Core) | It is the partner's evidence for boundary row m ("Comfortable with the living arrangement I expect"; "9.11 Possibly = Discuss"). Whether *someone else* declared row m is unknowable when this person answers, so any trigger can hide a real mismatch. One short question. | Ask only when 9.10 is "Near my or their family", "With family (joint household)" or "I'm open to any of these", **or** 9.4 is "Very involved" or "Involved". | **Accepted:** always ask (treated as Core) |
| **10.3** | "If things went well, when would you want to take a serious next step (commitment, engagement or moving in)?" | **Always ask** (the wireframe options have no "casual" choice to exclude; see §2) | The question presumes a serious relationship is wanted. It feeds the Timeline facet (SIM-O) and row g's Discuss rule; "No fixed timeline" already acts as a wildcard. | Ask only when intention is "Something long-term" or "Already together — want clarity". | **Accepted:** always ask |
| **10.6** | "How do you feel about living together before marriage?" | Show unless 10.3 is "No fixed timeline" **and** intention is "Exploring something new" | Presumes marriage is on the table. Feeds the Cohabiting facet (CAT-S). | Show whenever 10.3 was shown and not answered "No fixed timeline". | **Accepted:** main proposal |
| **11.10** | "If you have or want children, how would you want them raised in terms of religion or spirituality?" | Show when 9.1 is **"Yes, living with me"** or **"Yes, not living with me"**, **or** 9.2 is **"Definitely yes"**, **"Probably yes"** or **"Unsure"** | The item's own condition ("If you have or want children"). Feeds Upbringing (CAT-S) and boundary row k. | Same, but also skip when 11.8 is "Not important" (the religiosity weight is low anyway). | **Accepted:** main proposal. Alternative **rejected** (a partner may rely on 11.10 for row k) |
| 10.4, 10.5 | Relocation; long distance | Already specified: shown in the **session** when 17.3 ("Do you currently live in the same city?") is "No" or "Not sure yet". | Discuss-only items, never scored. | — | No change |

**Consequence: approved change (D-048).** A branch that is not shown because its trigger is false makes
the facet **ineligible** for the pair (no coverage or confidence penalty); a branch that is shown but
skipped stays missing. This is an approved deviation from Math v4's special-codes rule, shipped as
scoring **4.1.0**. Across the golden pairs this change alone moved coverage on 100 of 210 vectors
(Spiritual 51, Values & Lifestyle 13 by dimension), confidence on 28 (18 dimensions up, 10 down; every
drop is a synthetic child-free profile that still carried an 11.10 answer, which the UI never shows) and
the pair band on 9 (all up).

## 2. Relationship intention (profile) and boundary row g

The PRD lists "relationship intention" on the profile; no option list exists anywhere in the docs. Row g
("Wants the same kind of relationship as I do") needs an **intention matrix** to ever produce a confirmed
mismatch. Until then the engine can only raise Discuss from the timeline (D-032).

**Status: accepted 18 Oct 2026.** Options = wireframe 03 (D-044); matrix as proposed; option (a), row g is
Discuss-only; the partner never sees the other person's intention (D-049).

### Options: already in the wireframe (update, 18 Oct 2026)

Branding wireframe 03 ("Profile setup") already defines this field as **"What are you hoping for?"**, so the
profile uses those options (D-044) instead of the list first drafted here:

| Code | Label (wireframe 03) |
| --- | --- |
| `long-term` | Something long-term |
| `exploring` | Exploring something new |
| `together-want-clarity` | Already together — want clarity |
| `not-sure` | Not sure yet |

### Proposed intention matrix (A rows × B columns; 0 = confirmed mismatch), rebased on those options

|  | long-term | exploring | together-want-clarity | not-sure |
| --- | --- | --- | --- | --- |
| **long-term** | 1 | 0.5 | 1 | 0.5 |
| **exploring** | 0.5 | 1 | 0.5 | 0.5 |
| **together-want-clarity** | 1 | 0.5 | 1 | 0.5 |
| **not-sure** | 0.5 | 0.5 | 0.5 | 0.5 |

**Consequence to confirm:** with the wireframe's options there is **no pair that is clearly incompatible**,
so row g could never produce a confirmed mismatch (only Discuss). The wireframe has no "something casual"
option, which is what made a hard conflict possible in the first draft. Options: (a) accept that row g is
Discuss-only and rely on the timeline rule; (b) add "Something casual for now" to the profile options; or
(c) treat "long-term" vs "exploring" as a mismatch (0). Recommendation: **(a)**. It needs no change to the
approved wireframe and never manufactures a conflict from an ambiguous answer. **Chosen: (a).**

### Proposed row g rule (Math v4 §4.2)

- **Confirmed mismatch:** intention matrix fit 0 (none exist with the wireframe options; see above).
- **Discuss:** matrix fit 0.5 (open or unsure on either side), **or** timeline 10.3 two or more steps apart
  (current rule, D-032).
- **Clear:** otherwise.
- Intention is used **only** as constraint evidence for row g, never as a scored facet, as Math v4 lists it.

### Open questions on this proposal

1. Should the partner ever see the other person's intention? Proposed: **no** (privacy rule; only the
   consideration's existence crosses). **Agreed**, and the consideration's wording must not reveal which
   side raised it.

## 3. D3 end anchors (D-004): open, nothing implemented

**D3, full wording (item bank v2.1):**

> How much do you enjoy each kind of conversation? (playful banter / debating ideas / deep personal talk / sharing interests)

Format MX (matrix), Depth stage, options column "5-point", no labels. Rows:

1. Playful banter and humour
2. Debating ideas and opinions
3. Deep, personal conversations
4. Sharing interests—books, films, news

Facet: Conversation modes (Intellectual), SIM-P switched by 1.7, Low weight.

The item bank's only other "How much …" 5-point item is **11.1** ("How much do religion or spirituality
shape your life?": *Not at all / Slightly / Moderately / Very much / It's central to my life*). Its other
5-point matrices label every point with importance words (5.12, 14.1, 15.1: *Not important … Essential*),
which do not fit enjoyment.

| | Left anchor (point 1) | Right anchor (point 5) | Middle points |
| --- | --- | --- | --- |
| **Proposed** | Not at all | Very much | Unlabelled dots, read as "2 of 5" etc. (the D-004 end-anchored scale) |
| Alternative | I don't enjoy it | I really enjoy it | Same |

Why the proposal: both anchors are words the item bank already uses on 11.1, a "How much" question; they
read naturally after the stem ("How much do you enjoy…? Not at all … Very much"), and they add no new
wording to the bank. Values stay evenly spaced 0, 0.25, 0.5, 0.75, 1 as now, so no scoring change.

