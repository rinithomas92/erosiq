# Progress (second brief: journey, priorities, illustrations, QA)

Theme work is tracked in `THEMES_PROGRESS.md` (all 7 themes done). This file covers the follow-up brief.

## Done
- **Task 3: landing illustration.** The sample Compatibility Map is gone from the landing hero (`components/marketing/example-map.tsx` deleted). In its place: `CoupleCafe` in `components/theme/couple-art.tsx`, one inline SVG whose strokes and fills come from theme tokens (`--art-line`, `--art-stroke`, `--tint`, `--accent`). Velvet Rose draws it in fine gold line (1.25 px). The steam uses the shared `.amb` classes, so reduced motion and the Decorations setting turn it off. The separate hero moment above the headline was removed so there is one illustration there.
- **Task 4 (partly).** `couple-art.tsx` also has `CoupleEarphones`, `HandsHeart` and `CoupleSofa`. Placed on the 404 page (`HandsHeart`) and the Home empty state (`CoupleEarphones`), replacing the themed "empty" moment there (one illustration per screen).

## Not done (stopped at the usage limit: weekly usage was 79% when this brief started)
Nothing below was started in code, so the tree is clean at the last commit.

### Task 1: connection journey and Review and confirm
What I found in the code:
- A session row is already created when an invite is created (`createInvite` in `server/domain/sessions.ts`, `INVITE_CREATED` then `WAITING_FOR_JOIN`). `acceptInvite` moves it to `JOINED` then `WAITING_FOR_ASSESSMENT` and calls `runCompletionGate`. The same happens in `answerRequest` for ErosIQ ID requests.
- Session ids are UUIDs. A readable id like `CS-1001` needs a new column (for example `sessions.public_no` from a sequence, shown as `CS-<n>`), added by migration `0011`.
- The completion gate (`runCompletionGate`) runs automatically as soon as both people have finished; there is no confirm step, so nothing freezes by consent. The gate also writes the snapshots (`insertSnapshot`).
- The connection page is `app/(app)/(main)/c/[id]/page.tsx`, fed by `server/loaders/connections.ts`; waiting, answering, analysing and free-result views already exist as components in `components/connection/` (`connection-parts.tsx`, `bill-panel.tsx`, `invite-landing.tsx`).
Suggested plan:
1. Migration: `session_confirmations (session_id, user_id, confirmed_at, assessment_version_id)` plus `sessions.public_no`. RLS like the other per-user tables (own row only; the partner sees only a boolean through a loader).
2. `server/domain/sessions.ts`: new `confirmAssessment(userId, sessionId)` (guarded, freezes that person's snapshot at confirm time); change the gate to require both confirmations instead of both submissions.
3. UI: a `StepTracker` (Invite accepted, Complete assessment, Review and confirm, Results, Report) on `/c/:id` showing own and partner status as done / not done only; a review screen grouped by section with Edit per section; a waiting card with a copy-link "Send a reminder" (in-app only).
4. Home cards: one card per session with its current step and one button, covering waiting for join, joined, waiting for assessment, ready, analysing, results, report locked/unlocked, declined, cancelled, expired, failed.
5. Keep the privacy rules: loaders return only done / not done for the partner.

### Task 2: split Priorities into its own section
- Current code: `components/assessment/priorities-page.tsx` and the part list in `lib/assessment/flow.ts` (`PARTS`, `partQuestions`, `isPartComplete`). Plan: add a `priorities` entry to the flow after the dimension parts, an intro screen ("Last step: what matters most to you", estimated time), then one area (or small group) per page with its own progress, autosave through the existing editor provider, and a completion screen that links to Review and confirm. Same items, scales and weighting.

### Task 4 (rest)
- Section complete, waiting-for-partner and calculating still use the theme's own moments (one illustration per screen; I did not replace the theme art there). The confirm step needs `CoupleSofa` once Task 1 exists.

### Task 5: full QA in all 7 themes
- Not run. It needs Postgres (`pnpm db:up`, `pnpm db:migrate`), two browser profiles and the finished Tasks 1 and 2.
- Verified so far: typecheck, lint, build; first-visit gate by curl; the picker renders all 7 tiles.

## Assumptions
- Couple art uses `--art-line` / `--art-stroke` defined on `:root`, on the Sweetheart block (so a Sweetheart scope inside Velvet Rose resets them) and on Velvet Rose.

## Known issues
- The landing couple art and the 404/empty illustrations were not looked at in a browser: the preview server could not start because another dev server holds this folder, and the browser pane refused the fallback port.
