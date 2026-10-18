# Proposals for product-owner review (D-006)

Nothing in this file is implemented. Each proposal is drawn from the item bank's own wording
(`../important documents/ErosIQ_Questionnaire_v2.1_item_bank.csv`) and Math v4. Mark each one
**Accept**, **Accept with change** or **Reject**; accepted ones become content and config in Milestone 4,
and row g's matrix becomes a new scoring version.

Already decided (D-006 answer, 18 Oct 2026): **Depth items are optional.** Skipping one lowers coverage
and confidence, never the score (consistent with D-028 and D-029).

## 1. Branch triggers

The CSV marks five base items as `Branched` but says what triggers only two of them (10.4 and 10.5:
"activated by 17.3"). Math v4 treats a branch that was not shown as **missing for both people** on any
facet that needs both answers, which lowers that dimension's coverage (special codes table).

| Item | Wording (item bank) | Proposed trigger | Why | Alternative |
| --- | --- | --- | --- | --- |
| **9.11** | "In future, I expect a parent or relative to live with me or depend on me" | **Always ask** (treat as Core) | It is the partner's evidence for boundary row m ("Comfortable with the living arrangement I expect"; "9.11 Possibly = Discuss"). Whether *someone else* declared row m is unknowable when this person answers, so any trigger can hide a real mismatch. One short question. | Ask only when 9.10 is "Near my or their family", "With family (joint household)" or "I'm open to any of these", **or** 9.4 is "Very involved" or "Involved". |
| **10.3** | "If things went well, when would you want to take a serious next step (commitment, engagement or moving in)?" | Show unless the profile's relationship intention is **"Something casual for now"** (see §2) | The question presumes a serious relationship is wanted. It feeds the Timeline facet (SIM-O) and row g's Discuss rule. | Always ask; "No fixed timeline" already acts as a wildcard. |
| **10.6** | "How do you feel about living together before marriage?" | Show when intention is **long-term**, **marriage** or **not sure yet** | Presumes marriage is on the table. Feeds the Cohabiting facet (CAT-S). | Show whenever 10.3 was shown and not answered "No fixed timeline". |
| **11.10** | "If you have or want children, how would you want them raised in terms of religion or spirituality?" | Show when 9.1 is **"Yes, living with me"** or **"Yes, not living with me"**, **or** 9.2 is **"Definitely yes"**, **"Probably yes"** or **"Unsure"** | The item's own condition ("If you have or want children"). Feeds Upbringing (CAT-S) and boundary row k. | Same, but also skip when 11.8 is "Not important" (the religiosity weight is low anyway). |
| 10.4, 10.5 | Relocation; long distance | Already specified: shown in the **session** when 17.3 ("Do you currently live in the same city?") is "No" or "Not sure yet". | Discuss-only items, never scored. | — |

**Consequence to confirm.** With these triggers, a child-free pair never sees 11.10, so Upbringing is
"missing" and the Spiritual dimension's coverage drops, exactly as Math v4 specifies. If you would rather a
branch that *does not apply* leave the facet ineligible instead of missing (no coverage penalty), that is a
change to Math v4's special-codes rule and needs your explicit OK. It would become a new scoring version.

## 2. Relationship intention (profile) and boundary row g

The PRD lists "relationship intention" on the profile; no option list exists anywhere in the docs. Row g
("Wants the same kind of relationship as I do") needs an **intention matrix** to ever produce a confirmed
mismatch. Until then the engine can only raise Discuss from the timeline (D-032).

### Proposed options (profile field, private like orientation)

| Code | Label |
| --- | --- |
| `long-term` | A long-term relationship |
| `marriage` | Marriage, eventually |
| `open` | Open to seeing where it goes |
| `casual` | Something casual for now |
| `unsure` | Not sure yet |

### Proposed intention matrix (A rows × B columns; 0 = confirmed mismatch)

|  | long-term | marriage | open | casual | unsure |
| --- | --- | --- | --- | --- | --- |
| **long-term** | 1 | 1 | 0.5 | 0 | 0.5 |
| **marriage** | 1 | 1 | 0.5 | 0 | 0.5 |
| **open** | 0.5 | 0.5 | 1 | 0.5 | 0.5 |
| **casual** | 0 | 0 | 0.5 | 1 | 0.5 |
| **unsure** | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 |

### Proposed row g rule (Math v4 §4.2)

- **Confirmed mismatch:** intention matrix fit 0 (long-term or marriage vs casual, either way round).
- **Discuss:** matrix fit 0.5 (open or unsure on either side), **or** timeline 10.3 two or more steps apart
  (current rule, D-032).
- **Clear:** otherwise.
- Intention is used **only** as constraint evidence for row g, never as a scored facet, as Math v4 lists it.

### Open questions on this proposal

1. Should "long-term" vs "marriage" be a full fit (as proposed) or 0.5? Many people say long-term without
   ruling marriage out or in.
2. Should the partner ever see the other person's intention? Proposed: **no** (privacy rule; only the
   consideration's existence crosses).
