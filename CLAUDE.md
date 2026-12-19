# ErosIQ — guide for Claude sessions

## Product in one paragraph
ErosIQ is a private compatibility assessment for two people who already know, have matched with, or
are considering each other. It is **not** a dating app or marketplace: no discovery, chat, feed or location.
Each person completes one reusable, versioned assessment privately. When both have finished a session, both
see the same free **Compatibility Map**: one pair band, six dimension bands with confidence markers, a
balance band, and a separate panel saying a consideration *exists* (never what it is). One bill per session (₹299) is paid by either person in full, or half each; once it is paid the couple report opens for both: a Together part they both read and a Just for you part each person reads alone, with two PDF downloads. ErosIQ
describes alignment between stated profiles; it never predicts whether a relationship will work.

> Until deployment: local only, zero cost, no new services. Existing integrations (R2, Resend, Sentry) must do nothing, without crashing, when their env keys are missing. Dev server on port 3200.

## Docs (read-only, never copy into the repo)
Path from repo root: `../important documents/`

| Doc | Decides |
| --- | --- |
| `user flow, brd, prd.pdf` | Aligned BRD/PRD/user-flow summary. **Product behaviour source of truth.** (Full PRD v1.0 is not in the folder; the § and OD refs in other docs point to it.) |
| `technical architecture - mvp.md` | Stack, monorepo, layer rules, 24-table data model, state machine, completion gate, API, RLS, Razorpay, testing, build order, locked product decisions |
| `ErosIQ — Branding Specifics.pdf` | Every pixel: logo, tokens, type, 26 pages and routes, wireframes, UX principles, components |
| `ErosIQ_Mathematical_Architecture_v5.md` | The scoring maths (Layers 1–6), implemented exactly. v5 is current (Layers 1–5 from v4; Layer 6 adds display scores, ranges, precision gate, attribution and the `SessionScores` contract); v4 is retired |
| `ErosIQ_Detailed_Report_Template_v1.md` | Free result and paid report, page by page, and the copy rules |
| `ErosIQ_reference_engine.py` | Python test oracle for the TS engine (copy in `tools/reference-engine/`) |
| `ErosIQ_Questionnaire_v2.1_item_bank.csv` | Question source of truth (copy in `packages/content/`) |

Full wireframe set (30 artboards incl. dark Map/Home/Question): https://claude.ai/artifact/CfB91S6BvnsuUkLws8zWbh (read-only reference).
Conflict order: **PRD > architecture > branding** for behaviour; **branding wins for visuals**. Docs beat prompts.
Ambiguities are resolved toward privacy + PRD and logged in `docs/decisions.md`.

## Locked stack (pin exact versions; see package.json)
pnpm workspaces · Next.js 16.4.x App Router (React 19, Server Actions, `proxy.ts`) · TypeScript 5.x strict ·
Tailwind CSS 4 + shadcn/ui (Radix) · React Hook Form + Zod · TanStack Query · Serwist PWA ·
Drizzle ORM + `pg` Pool on Neon Postgres 17 (Singapore; local Docker Postgres in dev) · Better Auth 1.7.x
(Google, email + password, phone + password; verification TODO, D-090) · Razorpay · Resend + React Email · Cloudflare R2 ·
`@react-pdf/renderer` (couple report PDFs, on request, never stored) · `json-logic-js` · Vitest, fast-check, Playwright · Sentry · Vercel (`sin1`).
Never add: Redis, queues, GraphQL, a separate scoring service, Supabase, any generative AI.

## Layout
```
apps/web/            Next.js app: app/ (marketing)(auth)(app) admin api · server/{actions,domain,db,auth,payments,notify} · components/ · proxy.ts
packages/engine/     v4 engine, pure TS, no I/O · test/golden/ from the Python oracle
packages/content/    item bank CSV, scoring/v4.0.0.json, copy/ (human-written report text), rules
tools/codegen/       CSV -> typed items + seed SQL      tools/reference-engine/  Python oracle + vector generator
docs/decisions.md    every ambiguity we resolved, with doc refs
```

## Layer rules (enforced by ESLint import boundaries)
1. `packages/engine` imports nothing from the app, DB or network. Plain objects in, plain objects out.
2. `server/domain` is the only code that changes session, report or payment state (guarded `WHERE state = <expected>`).
3. UI components never query the DB; they call Server Actions or read server-rendered data.
4. Only `server/db` knows about tables.
5. Content is data: questions, parameters, matrices, cut-points, copy and rules live in `packages/content`. Never hand-copy a question into a component; import generated item definitions.

## Non-negotiable product rules
- A partner's raw answers, priorities, boundaries, custom-question answers and section 17 answers never appear in
  any payload sent to the other person. Enforced by RLS (`erosiq_app` role, `FORCE ROW LEVEL SECURITY`,
  `set_config('erosiq.user_id', …, true)`) **and** a CI test over every action's return type.
- Math v5 (D-089): the free result shows only the overall ErosIQ Index ("68 / 100", never %), its band, range, confidence and a consideration flag. Directional and area scores are paid only, and each payload is filtered server-side by Layer 6.8. A score that fails the precision gate shows its band, never a number.
- Bands: Pair: Strong / Moderate / Some alignment (or a two-band range).
  Balance: Balanced / Somewhat uneven / Notably uneven. Dimension below coverage floor: "not enough answers".
- Non-negotiables sit outside the average. Free map shows only that a consideration exists for a dimension.
  Hard conflict caps the pair band at "Some alignment".
- Safety items 5.13 and 13.1, free text 16.1 and section 17 are never scored.
- Only a signature-verified webhook changes a bill (`session_bills`, locked row; unique `payment_entitlements.session_id`).
  The browser callback only triggers a refetch. A duplicate or excess payment is refunded automatically, with a reason.
- Couple report (docs/plans/couple-report-v2.md): `buildCouplePayload` is identical for both people; `buildPrivatePayload` has one shape
  for everyone. Never send norm constants, raw internal values (D, O, I), standard errors, facet weights or points, or the other
  person's tiers to the browser. Items 5.13 and 13.1 feed nothing; everyone gets the same fixed `SAFETY.NOTE`.
- No AI/LLM in scoring or report text. All copy is human-written in `packages/content/copy`.
- Banned in all copy (lint-enforced): "predicts", "guarantees", "diagnosis", "soulmate", "perfect match",
  "match" as a verdict. Results describe; they never predict.
- 18+ gate on DOB, server-side; under-18 data is not kept.
- Results are reproducible: frozen snapshots + questionnaire `2.1` / scoring `4.0.0` / engine git SHA.
  Immutable tables are protected by DB triggers.
- Engine implements Math v5 exactly (Layers 1–5 from v4, plus Layer 6); never simplify to a weighted average. Once v5 is green the maths is frozen: golden pair 68 (60–76), 57 (46–68), 79 (71–86), Conflict 74 and 45. Parity with Python oracle to 1e-9.
- Zod strict schema on every action input. Secrets never in git; `.env.example` documents every variable.

## ErosShield (verification and safety; docs/decisions.md D-099 to D-113)
A gate in front of the assessment, never part of the maths, scoring, questionnaire or reports. Phone + email one-time codes (proof of possession, **not** a login), a live selfie, risk rules, optional or risk-triggered ID, reports/blocks and a reviewer queue.
- One policy object decides strictness: `apps/web/server/shield/policy.ts` (mandatory / tiered / premium_only). Free dev adapters sit behind `OtpSender`, `IdVerificationProvider`, `VideoIntroProvider` (`server/shield/providers/`); they refuse to run on a Vercel production deployment.
- Never store a selfie, frame or ID image. Only results, keyed hashes (`SHIELD_HASH_KEY`) and a 64-bit selfie fingerprint. Rate limits and OTP counters live in Postgres, never memory.
- Client-side liveness is a DEV PLACEHOLDER (D-099): replace it with a server-side provider before launch.
- All `shield_*` tables are written by `server/domain/shield*.ts` only. A reported person can never read who reported them (no grant to the app role). `shield_audit_log` is append-only.
- Gate: own PASSED for `/assessment`; both people PASSED for session answers, review/confirm and the completion gate. `devSeedPassed` and the demo/e2e seeds are dev and end-to-end only.
- Camera allowed on `/shield/verify/selfie` only (proxy.ts). The face model loads only there.
- Every ErosShield screen works in all seven themes: themed emblem `themes/<id>/shield.tsx` via `<ThemedShield />`, badge seals shaped by `.sh-seal` tokens, motion classes `.sh-*` in `styles/theme-motion.css` (off under Calm/Off and reduced motion). Verify with `e2e/shield.spec.ts` (`pnpm exec playwright test e2e/shield.spec.ts --workers=1`).

## Design rules (Branding Specifics)
- Themes (spec: `important documents/ErosIQ — Theme System Spec.pdf`): seven `[data-theme]` blocks in `apps/web/styles/themes/*.css` (Sweetheart, Plush picnic, Rainy café, Golden boardwalk, Cloud nine, Moonlit, Velvet Rose). There is no light/dark mode. Never eyeball hexes; every colour comes from a theme token. First visit goes to `/vibe` (Choose your vibe) before anything else; the choice is saved in the `erosiq-theme` cookie and localStorage, and in `user.theme` once signed in (the account wins). Screens use only the slots in `components/theme/theme-slots.tsx`; theme art lives in `apps/web/themes/<id>/`. Reports follow Sweetheart (`data-theme="sweetheart"` scope); PDFs are Sweetheart too.
- Fonts via next/font (D-082): Newsreader (display 40–64px, questions 28–32px, card/section titles 500 at 24px; optical
  sizes; italic for at most one accent word per screen) and Plus Jakarta Sans 400–700 (UI; body 16px, report 17px/1.7,
  labels 14px, min 14px), tabular numerals for scores. Headings 40px and up: letter-spacing -0.01em. Widths: 1200 app, 680 question, 70ch report.
- Header: horizontal lockup at 40px, swaps to the dark file on Moonlit and Velvet Rose. Logo files in `apps/web/public/brand/`
  are the approved SVGs; never redraw, recolour, stretch, shadow, outline or place the dark file on light.
- One Plum primary button per view. Burgundy only on the Map upsell card and Unlock page; never on Plum.
- Selected answer = theme fill + 2px border + the theme's marker icon, always all three.
- Consideration panel = Tint bg, Plum border, triangle icon. Error red `#A12C3A` only for fixable errors.
- No red/green verdicts, no colour-only signals, no shadows (use surface steps), no confetti, no emoji in UI.
- Rose `#C98295` is never text on Ivory.
- One header and footer everywhere (D-092). Signed out: How it works · Who we are · Pricing · Sign in · Sign up. Signed in: Home · My assessment · Who we are · Invite someone · account menu.
- Mobile-first: answer rows ≥56px, 48px pill buttons, visible 3px focus ring, no horizontal scroll at 360px.
- Questions: one per screen, five stacked options (never a slider), keys 1–5 + Enter on desktop,
  "Question n of N", autosave "Saved", Save & exit, sensitive notice before Intimacy & Affection.
- Motion 200–300ms fades/slides, skeletons not spinners, all off under `prefers-reduced-motion`.
- Every visibility-sensitive screen (profile, invite, sensitive notice, map, report) says who sees what in one sentence.
- Only the 26 pages and routes in the branding doc. Don't invent pages.

## Dev commands
Env: copy `apps/web/.env.example` to `apps/web/.env` (local values work with Docker). Decisions: `docs/decisions.md`.
Accounts: `docs/accounts-checklist.md`. DB roles: `erosiq_app` (requests, RLS), `erosiq_system` (domain only, via
`withSystem`), `erosiq_auth` (Better Auth). Security SQL: `apps/web/server/db/migrations/0001_security.sql`.
```
pnpm install
pnpm db:up            # local Postgres 17 in Docker
pnpm db:migrate       # drizzle-kit migrations + RLS/trigger SQL
pnpm codegen          # item bank CSV -> packages/content/generated + seed SQL
pnpm dev              # apps/web on http://localhost:3000 (/design = dev-only design system page)
pnpm typecheck && pnpm lint && pnpm test
pnpm test:e2e         # Playwright
pnpm golden           # regenerate golden vectors from the Python oracle (after any scoring change)
pnpm test:oracle      # oracle == supplied reference on shared facets; pnpm calibrate for cut-points
```
Every stub carries `TODO(doc §section)`. Small, focused commits.
