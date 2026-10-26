# Couple Report v2 + PDF + Split payment: plan

Status: Phase 0 (plan only). Branch `couple-report-v2`, cut from the baseline commits on `main`.
Authority: `ErosIQ_ClaudeCode_Prompt_1_Couple_Report_and_Split_Payment.md` wins over the Redesign v1 brainstorm.
Owner answers of this session override the prompt where they differ (listed under "Decisions").

## Decisions already made by the owner

| Topic | Decision |
| --- | --- |
| Spec | Prompt 1 is the full spec. No Redesign v1 doc. |
| Math | v5 is current. Finish the in-progress v5 work first; freeze the maths once green. `CLAUDE.md` is updated from v4 to v5. |
| Baseline | Existing uncommitted work committed in 4 commits (not stashed); work continues on `couple-report-v2`. |
| Payments | Extend, don't replace: `PaymentProvider` wraps the existing Razorpay route and `PAYMENTS_MODE` mock. |
| PDF | Keep `@react-pdf/renderer`. **Replaces the prompt's browser-print approach.** Two routes (Together, private), generated on request, no storage. Shared drawing layer feeds screen SVG and react-pdf `Svg`. Fonts local: Plus Jakarta Sans plus a Devanagari font. |
| Hosted services | Leave R2, Resend, Sentry, Vercel code alone; add nothing. Each must no-op when its key is missing. `Notifier` uses Resend if keyed, else console. `CLAUDE.md` gets "Until deployment: local only, zero cost, no new services." |
| Price | 29900 paise; half = 14950 exactly. Keep the odd-paise rounding rule for later price changes. |
| Data | One couple row plus two private rows per session. No backfill script; reseed dev data from fixtures; delete old personal-report code after the quality gate. |
| Dev port | 3200. |

## 1. Current state (what I found)

Verified on the baseline: `pnpm typecheck` clean, `pnpm lint` clean (copy lint: no banned phrases), `pnpm test` 333/333 unit tests pass (includes `packages/engine/test/layer6.test.ts`, the golden pair 68/57/79 and Conflict 74/45). DB (`test:db`) and Playwright suites were **not** run: Docker is up but no Postgres container is running. The Phase 1 concurrency tests need `pnpm db:up`.

### Engine and content (Math v5)
- Layer 6 exists: `packages/engine/src/{layer6,session,disclosure}.ts`, norms `packages/content/norms/norms-sim-v1.json`, copy `packages/content/copy/en/report-v5.json`.
- κ is already **1.25** in `scoring/v4.0.0|v4.0.1|v4.1.0.json`. v5's note about the prototype engine's 1.5 does not apply to the TS engine. (To confirm for the Python `reference_engine.py`/`DEFF`, see Open items.)
- `SessionScores` is defined in `layer6.ts` (types IndexScore, DimensionScores, FacetAttribution, Waterfall, PersonScores, SessionScores). Written to `results.session_scores` (migration 0007, uncommitted until the baseline commit). Disclosure filter `reportPayload(scores, side, display)` and `freeResult(scores)` exist.
- **Step 1 of the build is a conformance check** of this code against the v5 "Backend reference" contract (field by field), reported to the owner before anything is changed. Anything that disagrees with v5 is listed and asked about, not silently changed.

### Report (today)
- `server/domain/report.ts` + `server/loaders/report.ts` + `components/results/report-v5.tsx`: one personal report per person (`reports` table, unique `(session_id, owner_id)`, `payload` jsonb = that person's `ReportPayload`). Old copy-ID report (`getMyReport`) still coexists with `getMyReportV5`.
- `app/(app)/(main)/c/[id]/report/page.tsx` renders it. PDF: `app/api/reports/[sessionId]/pdf/route.ts` + `server/pdf/report-pdf.tsx` (`@react-pdf/renderer`, fonts from `@fontsource`, Latin subsets only).

### Payments (today)
- `server/domain/payments.ts` (modes beta-free / razorpay / test-stub / mock, `settle()`), `server/db/mutations/payments.ts`, `server/actions/payments.ts`, `app/api/webhooks/razorpay/route.ts`, `components/connection/{unlock-panel,mock-checkout}.tsx`, routes `/c/[id]/unlock` and `/c/[id]/checkout`.
- Tables: `payment_orders`, `payment_entitlements` (unique per session), `webhook_events`. A single full-price order unlocks; duplicate payment is refunded. No bill, shares, nudges or refund-reason records.
- `PaymentProvider` today is only `{ mode, createOrder }`.
- Price: `REPORT_PRICE_PAISE` in `@erosiq/content`.

## 2. Target

Per the prompt: Together (identical for both) + Just for you (owner only); visual-first chapters 0 to 9; PDFs for each; one session bill with Split / I'll cover it. Privacy table, banned words, and number-integrity rules are as in the prompt.

## 3. Phased build and files

Each phase ends with typecheck, lint, tests green and a commit on `couple-report-v2`. Feature flag `COUPLE_REPORT_V2` (env, default off until the quality gate passes).

### Phase 1: data layer (+ v5 conformance check)
- Add: `packages/engine/src/couple.ts` (or `apps/web/server/domain/couple-report.ts`): `buildCouplePayload`, `buildPrivatePayload`, fixed area order, mutuality names, fulfilment aggregates (3+ active facets rule). Engine maths untouched; these only consume `SessionScores`.
- Migration `0008_couple_reports.sql`: `couple_reports` (session PK, payload, template/copy/illustration versions, immutable via trigger), `private_reports` (session, owner, payload, versions; unique pair), RLS: couple readable by the two participants after PAID; private by owner only. 404 not 403 in loaders.
- `server/domain/report.ts` generates 1 couple + 2 private rows after the bill is paid; `loaders/report.ts` replaced by couple/private loaders.
- Tests: taint test (sentinels in every private input field of fixtures), deny-list key check, couple payload byte-identical for both viewers, private payloads same key set, golden pair unchanged.
- Fixtures 1 to 10 added to `apps/web/server/db/scripts/demo.ts` (or a new `fixtures.ts`) and to unit fixtures.

### Phase 2: report UI
- `/c/[id]/report` with Together / Just for you tabs. Components (server-rendered SVG): ScoreGauge, BridgeArrows, AreaFlower, SplitBar, FitDots, Seesaw, SignalBars, BuildingBlocks, PriorityMap2x2, PatternLoop, StatusChip, PartnerNeedsChecklist, BoundaryList. Illustration library (AreaScene 7 x 5 states, 4 explainers, cover, empty states).
- **Shared drawing layer** (new, `apps/web/components/report/draw/`): each visual defined once as primitives (`Svg, G, Path, Rect, Circle, Line, Text`) and rendered by two thin adapters, DOM SVG and react-pdf `Svg`. Uses only the SVG subset react-pdf supports (no CSS vars, filters, masks, `<use>`, CSS animation); colours come from a token map (CSS variables on screen, explicit light hex for PDF).
- Copy library v2 (`packages/content/copy/en/couple-v2.json` + `packages/content/src/couple.ts`), copy lint extension in `tools/copy-lint` (banned words, sentence length, unfilled slots, key existence). One number-formatting module. Number-consistency test.
- Navigation: chapter rail / bottom bar, deep links, last-read in `localStorage` (try/catch).
- Axe checks and screenshots 375/1280 x light/dark x fixtures.

### Phase 3: PDF (react-pdf, replaces prompt's print routes)
- Replace `app/api/reports/[sessionId]/pdf/route.ts` with `app/api/reports/[sessionId]/pdf/route.ts` (Together) and `.../pdf/private/route.ts` (owner only, 404 otherwise); auth + paid checks on both. Generated on request, never stored.
- `server/pdf/couple-report-pdf.tsx`, `private-report-pdf.tsx`: cover, contents, chapters each on a new page, folds expanded, page numbers, footer ("Written for A & B", session id), versions, non-prediction notice on the last page, A4, light theme, charts `wrap={false}`.
- Fonts: local files for Plus Jakarta Sans and Noto Sans Devanagari under `apps/web/server/pdf/fonts/` (copied from `@fontsource` packages, which are already dev-installed or added from npm: free, no network use at runtime).
- Download buttons on the report page link to those routes.
- Tests: generate PDFs for each fixture and check page count range, no blank pages, no chart split across pages, extracted text has key numbers and names, fonts embedded, taint check on text. Output saved under `test-results/pdf/`. Text extraction uses a free dev dependency (`pdfjs-dist` or `pdf-parse`).
- Any visual react-pdf cannot draw: reported to the owner, never dropped silently.

### Phase 4: session bill
- Migration `0009_session_bills.sql`: `session_bills`, `payment_orders` gains `share` and `amount_paise` (already has amount), `nudges`, `refunds` (with reason enum DUPLICATE / EXCESS / ABANDONED_HALF / SESSION_CANCELLED).
- `PaymentProvider` grows to `createOrder / verifyWebhook / refund`; Razorpay and mock implementations wrap existing code (mock gets failure / delay / duplicate / abandonment switches). `settle()` becomes the bill-aware webhook transaction (verify, insert event id, `SELECT … FOR UPDATE` bill row, add paid amount, PAID + entitlement, refund excess).
- Screens per the prompt: map bill card, `/c/[id]/unlock` choice + confirming + waiting + failed states, "your half needed" banner, home card states, building-report state.
- `Notifier` interface (Resend if keyed, else console), in-app notifications, nudge limits, `npm run jobs:daily` (`--now`, idempotent, day 7 and 30, keeps reconciliation), immediate refund on cancel / account deletion, README note on scheduling.
- Tests: state machine unit tests; real-Postgres concurrency tests (FULL+FULL, HALF+FULL, HALF+HALF different people, HALF+HALF same person); duplicate webhook no-op; Playwright two-context e2e.

### Closing
- Docs: `docs/qa/couple-report-v2-qa.md`, `docs/decisions.md` entries, `CLAUDE.md` updated (v5, local-only note, PDF section).
- Switch `COUPLE_REPORT_V2` on, delete old personal-report code (`getMyReport`, old copy-ID path, `REPORT_SECTIONS` use, old PDF) once the gate passes.

## 4. Migrations
`0007_v5_scores` (baseline), `0008_couple_reports`, `0009_session_bills`. `pnpm db:generate` + `db:migrate`; immutability triggers and RLS go in hand-written SQL beside them, as for `0001_security.sql`.

## 5. Risks
1. **SVG parity in react-pdf.** Gradients, text-on-path and some transforms behave differently. Mitigation: restrict the drawing layer to a tested subset and add a visual-diff check.
2. **Privacy of the fulfilment aggregates.** An aggregate over 3+ facets in both directions could leak a partner's targets. Mitigation: only the "most / some / few" level, thresholds from `display.aggLevels`, taint test with unique sentinels.
3. **Concurrency tests need real Postgres.** Needs `pnpm db:up` (Docker is installed, nothing running). I will use the local container only.
4. **Existing integrations without keys** (R2, Resend, Sentry): each must no-op; I will audit and add tests.
5. **Large scope.** Illustration library (35 scenes) and screenshots across fixtures are the heaviest items. Planned as parametric components, not 35 hand drawings.
6. **Two coexisting report shapes** during the flag period; the old path stays until the gate passes.

## 6. Test plan
Unit + property (copy lint, number consistency, payload builders, bill state machine); db integration (`pnpm test:db`, concurrency); Playwright e2e (two contexts); axe; PDF tests; screenshot review at 375/1280, light/dark, all fixtures; "no external calls" check (grep + network assertion in e2e).

## 7. Open items needing the owner (none block Phase 1 start except #1)
1. **v5 conformance report** comes first and will list any disagreements for you to rule on before I change engine code.
2. Python `ErosIQ_reference_engine.py` carries `DEFF = 1.5`; the TS engine is already at κ = 1.25 and the repo's oracle covers it. I will not touch the original reference file (it is hash-checked in CI); confirm that is fine.
3. `@react-pdf` text extraction in tests needs one free dev dependency (`pdfjs-dist`). OK to add?

## 8. Phase 1 results: v5 conformance check

Compared `packages/engine/src/{layer6,disclosure,session}.ts` and the norms file field by field with the v5 "Backend reference" and `ErosIQ_layer6.py`. **No engine code was changed.**

Matches v5: slope/Kelley formulas, likely range and precision gate, shared = mean of directions, caps at S(c25) - 1, balance band and gap, mutuality (0.05 / 0.09 / 1.28 SE), attribution and leverage, fit-state thresholds (0.90 / 0.60 / 0.30), Partner Needs states (0.90 / 0.50 / rho 0.50), signature, Python half-even rounding, κ = 1.25, and the golden pair (68 / 57 / 79, Conflict 74 and 45; `layer6.test.ts`, green).

Differences, all additive or already documented, none needing a change:
1. `SessionScores.perPerson[x].selectivityPercentile` and `balance.split` are **null** until a reference profile set exists (v5 6.4 needs M_X over 300+ profiles). The v5 contract types them as numbers. The couple report must handle null (the "standards vs fit" line is omitted).
2. TS adds `band`, `unclipped`, `rp`, `dimBase`, `weights`, `weakestLink`, `considerationDims` and per-facet `se`; extra audit fields, never rendered.
3. TS caps `lo` as well as `hi` (the Python caps `score` and `hi` only). Keeps lo ≤ hi.
4. LEV tiers use a placeholder population (`levTier` in the norms file) until `norms_facets` percentiles exist.

Python `ErosIQ_reference_engine.py` (DEFF = 1.5) left untouched, as agreed.

### Decisions the prompt left open (defaults chosen; tell me if you disagree)
1. **Waterfall in the Together part is not built.** The prompt asks for a dimension-level waterfall for both directions. Each step is `b_O × W_k × (D_k − μ_k)`, and D_k is recoverable from the displayed area score, so anyone could solve for the other person's priority weight W_k. That breaks rule 2. The Together payload therefore carries no waterfall; chapter 9 will build its picture from the two area scores only, unweighted. Each person's own waterfall is in their private part. If you want a weighted Together waterfall anyway, that is a privacy decision for you.
2. **Capped marker is symmetrical.** When a hard conflict caps the pair, both directional scores carry the "limited by a non-negotiable" marker, so the page never shows whose limit it was.
3. **Together shows fit states only for shared patterns**, not their points or weights (facet weights come from one person's importance ratings).
4. **A person's facet table drops level (LEV) facets**; those describe the partner's traits, and their "less developed" tier is the partner's private. Their points are kept as one subtotal per area so the table still adds up. (Found by the taint test.)
5. **Safety notice trigger** is a placeholder in `packages/content/src/couple.ts` (`SAFETY_TRIGGERS`): 5.13 answered "Very important" or "Non-negotiable", or 13.1 naming verbal humiliation, threats or physical violence. The reviewed copy text still has to be written. Needs your review.

### Phase 1 deliverables (this commit)
- `packages/engine/src/couple.ts`: `buildCouplePayload`, `buildPrivatePayload`, `areaOrder`.
- Migration `0008_couple_reports.sql` (tables, RLS, immutability triggers), schema, mutations, `server/domain/couple-report.ts`, queries and loaders (404 on no row), flag `COUPLE_REPORT_V2` (default off).
- Tests: `packages/engine/test/couple.test.ts` (deny-list keys, viewer-independent Together payload, same private shape, taint sentinels both directions, area order, aggregate rule, facet table reconciliation), `couple-reports.db.test.ts` (storage, RLS, immutability), safety trigger unit test.
- Still to come in later phases: taint checks over rendered HTML (Phase 2) and PDF text (Phase 3); fixtures 1 to 10 as seeded data (Phase 2, with screenshots).

## 9. Owner review of the five defaults (applied)
1. No waterfall in Together: approved. Norm constants (mu, sigma, b, R-bar), internal values (D, O, I) and standard errors never reach the browser; the deny-list test now checks for them (`mu sigma b slope R rBar tau mse2 D O I SE seO`).
2. Capped marker on both directions: approved. When the pair is capped the "average of the two arrows" sentence is replaced by `BIG.AVERAGE.CAPPED`; a render test confirms the false sentence never appears. No capping maths changed.
3. Shared patterns show fit states only: approved.
4. Level facets: each private facet table has one combined row, "What {partner} brings (combined)", with the summed points. Base plus points equals the area score (tested on every fixture).
5. Safety: **no trigger.** Everyone gets the same fixed "Healthy relationships" note (`SAFETY.NOTE`, placeholder text marked needs review, no helpline names or numbers). Items 5.13 and 13.1 feed no score, payload field or copy rule. The trigger code, `SAFETY_TRIGGERS` and the response query were removed.

## 10. Phase 2 notes
- Copy library v2: `packages/content/src/couple-copy.ts` (keys by area and state generated in loops). Deviations from the prompt's key shapes, to keep the file reviewable: mutuality lines are `MUTUAL.{EVEN|LEANS|LEANS_CLEARLY}.{LABEL|LINE}` with a `{x}` slot for the named person (not one key per area), and facet names reuse the free result's wording (`FACET.{f}.NAME`). The lint test (`packages/content/test/couple-copy.test.ts`) checks banned words, sentence length, slots, mirrors, that every literal key used in report code exists, and that a missing key or slot throws instead of rendering blank.
- Drawing layer: `apps/web/components/report/draw/` (scene primitives, token map with light hex for the PDF, screen renderer). Charts and illustrations are scene builders, so Phase 3 renders the same scenes with react-pdf `Svg`.
- Pattern loops: Together shows the two shared patterns (pursue and withdraw, reassurance and distance) when their fit state is not in sync. "Support need vs style" and "closeness vs space" depend on one person's own targets, so they appear only in that person's Just for you tab.
- Layer rule: the report UI imports types only through `@/server/loaders/couple-report`; fixtures live in `server/domain/couple-fixtures.ts` behind `server/loaders/couple-fixtures.ts`.
- Preview and QA: `/design/report/1` to `/10` (dev only), `tools/qa/report-shots.mjs` (screenshots), `e2e/couple-report.spec.ts` (axe, console errors, no sideways scroll; run with `E2E_BASE_URL` against any running server).

## 11. Phase 3 notes (PDF, react-pdf, per owner answer)
- Two routes: `GET /api/reports/[sessionId]/pdf` (Together, either participant, once paid) and `.../pdf/private` (owner only). 401 signed out, 402 unpaid, 404 for strangers and for anyone else's private pages (never 403). Made on request, `private, no-store`, never stored. With the flag off the old route still serves the old report.
- Same scenes, two renderers: `components/report/draw` scenes are drawn on screen as SVG and in the PDF by `server/pdf/pdf-scene.tsx` (react-pdf `Svg`, light hex colours). Every chart and illustration draws in the PDF; nothing was left out.
- Fonts from local files: Newsreader, Plus Jakarta Sans, and Noto Sans Devanagari (`@fontsource/noto-sans-devanagari`, new free npm dependency). Text is split by script because the Devanagari font has no spaces or punctuation.
- Layout: A4 portrait, light, fonts embedded, selectable text, cover, contents (linked), each chapter on a new page, every fold open, footer with "Written for A & B", session id, generated date and "Page n of N", last page carries versions and the non-prediction notice. Cards and charts use `wrap={false}`.
- Known limits: (1) the contents page lists chapters as links without page numbers (react-pdf cannot know a destination's page number in one pass); (2) plain-text extraction of Devanagari from a PDF returns letters in shaped order (the printed names look right); (3) one area card per page in the longer cases leaves white space.
- Download buttons sit under the tabs. File names: `ErosIQ-{NameA}-and-{NameB}-{SessionID}.pdf` and `ErosIQ-{Name}-private-{SessionID}.pdf` (names cleaned, Unicode letters kept).
- Tests (`pdfjs-dist`, dev only): page count range, no blank pages, key numbers and names in the text, fonts embedded and none of the standard unembedded ones used, charts and area cards not cut across pages, taint checks on the text, route access rules. PDFs for every fixture are saved under `test-results/pdf/`. Render any of them to images with `node tools/qa/pdf-to-png.mjs <file.pdf>` and `node tools/qa/sheets.mjs`.
- Dev-only: `/design/report/{1..10}/pdf` (and `?as=A`) makes the same PDF under the Next runtime, to prove font paths and bundling there.

## 12. Phase 4 notes (the session bill)
- One bill per session (`session_bills`, migration 0009): `paid_paise` only moves inside the verified-webhook transaction, under a row lock; `payment_orders.share` (HALF, FULL, REST); `nudges`; `refunds` with a reason (DUPLICATE, EXCESS, ABANDONED_HALF, SESSION_CANCELLED). The rules are pure functions in `server/domain/bill-math.ts` (unit tested); `server/domain/payments.ts` applies them, `bills.ts` is the person's view, nudges, "get my half back" and the sweep, `refunds.ts` carries refunds out after commit (row-locked, never twice, retried while the provider is down).
- `PaymentProvider` wraps the existing Razorpay code, the local test stub and the mock. The mock delivers real signed webhooks, and its test switches cover a failed payment, a late webhook, the same webhook twice and walking away.
- Daily job: `pnpm jobs:daily [--now ISO]` (reconcile payments, bill sweep, pending refunds; safe to run any number of times). Also served by `/api/cron/bill-sweep` for a scheduler at deploy time.
- Screens: bill card on the map, `/c/[id]/unlock` (choose, confirming, waiting, your half needed, building, failed), Home banner and connection card states.
- Found and fixed: deleting an account that has payment records failed (foreign-key ordering); fixed in `deleteUserCascade` with a test.

## 13. Closing (done)
Quality gate passed (see `docs/qa/couple-report-v2-qa.md`), so the feature flag and the old personal-report code are gone: the old report page, PDF, loader, copy blocks, rules and single-payment panel are deleted, and the couple report and the bill are the only path. The old `reports` table is left in the database, no longer written, until the owner confirms it can be dropped. No backfill was made (no real users): reseed from the fixtures (`pnpm db:demo`).
