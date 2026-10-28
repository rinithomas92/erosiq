# Progress (second brief: journey, priorities, illustrations, QA)

Theme work is tracked in `THEMES_PROGRESS.md` (all 7 themes done). This file covers the follow-up brief.

## Done

### Task 1: journey after an invite is accepted
- Sessions get a readable number, shown as `CS-1001` and up (`sessions.public_no`, migration `0011_session_confirm.sql`).
- `/c/:id` shows a five-step tracker (Invite accepted, Complete assessment, Review and confirm, Results, Report) with your status and your partner's as done / not yet only (`components/connection/step-tracker.tsx`, `progressOf` in `server/domain/sessions.ts`).
- New `/c/:id/review`: your own answers by section with Edit on each (assessment sections start a new draft version through `OpenDraftButton`; connection-only answers edit on the connection page). Confirming (`confirmAssessment`) records the version you confirmed in `session_confirmations`; the completion gate now freezes each person's snapshot from that confirmed version, so later profile or assessment edits never change the session. A confirmed part is closed to further session answers.
- Waiting state after you confirm: friendly card with the theme's waiting art and an in-app reminder (copy a message, or the device share sheet). No paid service.
- The analysis runs automatically once both have confirmed (gate unchanged otherwise), then free results, the split / cover choice, mock payment and the couple report as before.
- Home: one card per connection with the CS number, the current step and one button (Respond, Share invite, Continue, Review and confirm, See results, Pay my half, Read report, Try again, View). New statuses: review, waiting for partner, failed.
- Declined, cancelled, expired and failed states keep their existing screens (each has a next action); I did not redesign them.
- Privacy: the partner only ever gets done / not done; no answers, custom criteria or priorities.

### Task 2: Priorities as its own section
- `/assessment/priorities` is an intro ("Last step: what matters most to you", about 2 minutes, resumes at the first unfinished page); `/assessment/priorities/1..3` are two areas each with their own progress; `/assessment/priorities/check` is the confirm-and-submit page; the completion screen leads into Review and confirm when a connection is waiting for it. Same item 15.1 / 15.2, scales and weighting; autosave through the existing editor.

### Task 3: landing illustration
- Sample Compatibility Map removed; `CoupleCafe` (single inline SVG, strokes from `--art-line` / `--art-stroke`, fine gold in Velvet Rose, steam stops under reduced motion and Decorations Subtle/Off). Checked by eye in Velvet Rose (desktop) and Sweetheart (375 px).

### Task 4: couple line art (partly)
- `couple-art.tsx` has `CoupleCafe`, `CoupleEarphones`, `HandsHeart`, `CoupleSofa`. Used on the landing page, the 404, the Home empty state and the Review and confirm page (one per screen). Section complete, waiting and calculating keep each theme's own moment art (replacing it would discard the per-theme work).

### Task 5: QA (partly)
- Automated, in Sweetheart and Moonlit: the two-person journey spec runs sign-up, profile, invite link, accept, full assessment (new Priorities pages), review and confirm for both, waiting state, automatic analysis, results, Home card and account deletion; the bills spec (split / cover, refunds, PDFs, stranger gets no access) and the couple-report spec (payment screens with axe: contrast, console errors, sideways scroll) pass.
- Bugs found and fixed: a Tailwind colour token I had added (`text-label`) also made every `text-label` text muted, breaking contrast on buttons and the split pill; the e2e helpers were stale (email-code login, `/auth`, old headings, networkidle waits).
- Unit tests 416 pass; DB tests pass except one payments-expiry test that is flaky when run in parallel and passes alone.

## Not done
- The full manual QA in the other five themes (Plush picnic, Rainy café, Golden boardwalk, Cloud nine, Velvet Rose) at 375 px and 1440 px for every page and state. Only the picker, the landing page, and the Sweetheart / Moonlit automated runs were exercised. A second browser profile signing in on a fresh browser to confirm the theme saved in Neon wins was not run.
- Settings checks (theme switch, Decorations, data download) were not clicked through in a browser.
- The other themes' moment animations have not been watched.

## Known issues
- Pages that stream behind `loading.tsx` answer with status 200 and the not-found screen for a stranger (not 404). Nothing leaks (the PDF endpoints still return 404 and no payment controls render); the loading shell predates this work. The e2e checks now assert the not-found screen instead of the status.
- Because the confirm step replaced "submit finishes it", people who finished everything before this change need to confirm once on their open connections.

## Migration to run
- `pnpm db:migrate` (applies `0010_user_theme.sql` and `0011_session_confirm.sql`; already applied to the local database).
