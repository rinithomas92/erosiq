# Couple Report v2: QA

Branch `couple-report-v2`. Spec: Prompt 1 plus the owner's answers (see `docs/plans/couple-report-v2.md`, sections 8 to 12). This file says what was tested, where the screenshots are, and what is still limited.

## Nothing external was added

- No new account, API key, hosted service or paid dependency. Nothing in the app calls an external service when the keys are missing: photos (R2), email (Resend) and error reporting (Sentry) do nothing, without crashing (`server/local-only.unit.test.ts`). Email goes through a `Notifier`: Resend when `RESEND_API_KEY` is set, otherwise a console notifier that logs the email it would send (recipient, subject, body).
- Payments run on the mock provider: a practice checkout page that delivers a real, signed webhook to the real handler. The Razorpay provider is kept ready behind the same `PaymentProvider` interface and is not live.
- New npm packages, all free: `@fontsource/noto-sans-devanagari` (PDF font, local files) and `pdfjs-dist` (dev only, reads PDFs back in tests). `@react-pdf/renderer` was already in the project.
- Everything runs on this machine: Postgres in Docker, Next.js, no deployment settings were added.

## What was tested

| Area | How | Result |
| --- | --- | --- |
| Maths unchanged | `packages/engine/test/layer6.test.ts` golden pair (68, 60 to 76; 57, 46 to 68; 79, 71 to 86; Conflict 74 and 45); the same numbers from the fixture builder | green, unchanged |
| Payload privacy | `packages/engine/test/couple.test.ts`: deny-list of keys (weights, priorities, rows, severities, selectivity, facet points, norm constants, raw values, standard errors), Together payload identical for both viewers, same private shape for everyone, sentinel (taint) values in every private input of both people never reach the other person's payload | green |
| Rendered pages | `server/domain/couple-render.unit.test.tsx`: ten fixtures render with no `NaN`, `undefined` or banned word; every number on the page comes from the payload; the capped pair never states the average; Devanagari and 32-letter names; the other person's weights never appear in the page | green |
| Arithmetic | `server/domain/couple-fixtures.unit.test.ts`: overall is the average of the two arrows unless capped; each person's waterfall (base plus steps) lands on their score; facet points plus the "What {partner} brings (combined)" row equal each area score; on all ten fixtures | green |
| Copy | `packages/content/test/couple-copy.test.ts`: banned words, sentence length, unfilled slots, mirrored lines, every key used in code exists, a missing key or slot throws | green |
| PDFs | `server/pdf/couple-pdf.unit.test.tsx` (pdf.js): page count range, no blank page, key numbers and names in the text, footer and page numbers, fonts embedded and no unembedded standard font drawing text, area cards and charts not cut across pages, taint checks on the extracted text, the private PDF has the reader's pages only | green |
| PDF routes | `server/pdf/routes.unit.test.ts`: 200 with a private no-store named download; 401 signed out; 402 unpaid; 404 for strangers, for anyone else's private pages and for a bad id. The same rules end to end in `e2e/bills.spec.ts` against the production build | green |
| Bill rules | `server/domain/bill-math.unit.test.ts`: halves, the two buttons, every capture case, nudge limits, day 7 and day 30 | green |
| Bill against real Postgres | `server/db/test/bills.db.test.ts`: split path, cover path, shares the server refuses, "pay the rest", FULL+FULL, HALF+FULL, HALF+HALF from different people and from the same person, duplicate delivery, failed payment, forged signature, nudges, the daily job (nothing before day 7, one offer, a refund and a fresh bill on day 30, safe to run again), "get my half back", deleting an account before the bill is paid, an odd price, price 0. After every case: paid never exceeds the price, at most one entitlement, money in minus refunds equals what the bill holds, no refund left pending | green |
| Storage and access | `server/db/test/couple-reports.db.test.ts`: one couple row and two private rows only after the bill is paid; participants read the couple row, an owner reads only their own private row, a stranger sees nothing; rows cannot be changed or deleted | green |
| Two browsers | `e2e/bills.spec.ts` (production build, practice checkout, fresh demo people each time): split happy path, cover path, payment fails, late webhook, same webhook twice, walking away, nudge limit, a partner who never pays (daily job at day 7 and day 30), a stranger gets 404 on every page and PDF, both PDFs download | green |
| Accessibility | `e2e/couple-report.spec.ts` (axe, serious and critical): ten fixtures, Together and Just for you, light and dark, desktop and mobile; thirteen payment screens, light and dark; no console errors; no sideways scroll | green |

## Screenshots

- `docs/qa/screenshots/couple-report/`: every fixture (1 to 10), Together and Just for you, at 375 and 1280 pixels wide, light and dark (80 files). Made with `node tools/qa/report-shots.mjs`.
- `docs/qa/screenshots/payments/`: all thirteen payment screens (choose, waiting, waiting with a nudge cooldown, your half needed, confirming, failed, building, a gift, ready, and the four bill cards on the map) at 375 and 1280, light and dark (52 files). Made with `node tools/qa/pay-shots.mjs`.
- Sample PDFs for every fixture are made by the tests into `test-results/pdf/` (not committed). Render any to images with `node tools/qa/pdf-to-png.mjs <file.pdf>` and `node tools/qa/sheets.mjs`. The golden, hard-conflict and long-name PDFs were inspected page by page.

The pages were looked at by eye, and what was found was fixed: overlapping labels on the split bar, clipped table columns on phones, a degenerate "between 40 and 40" range on a capped score, Devanagari initials missing in the PDF drawings, white pages from oversized charts, a disabled-looking "Read" button while the report builds.

## Found and fixed along the way

- Deleting an account that has payment records failed with a foreign-key error (Postgres could not null the payer while the order still pointed at a session the cascade had removed). Fixed in `deleteUserCascade`, with a test. This existed before this work and would have blocked any real account deletion after a payment.
- The taint test found that a person's own facet table included the partner's "less developed" level tiers. Those rows are now left out and folded into one combined row per area.

## Known limitations

- The contents page of the PDF lists chapters as links without page numbers (react-pdf cannot know a chapter's page in one pass).
- Text extracted from a PDF returns Devanagari letters in shaped order; the printed names look right.
- Chart text is drawn in scene units; on a 320 pixel wide phone it scales to about 12 pixels.
- The "Healthy relationships" note (`SAFETY.NOTE`) is placeholder text marked "needs review", with no helpline names or numbers. The owner writes the final wording.
- The footer links to `/privacy`, `/method` and `/terms`, which do not exist yet (before this work); their prefetches return 404. The checks ignore those three.
- Selectivity and the "standards versus fit" line need a reference set of profiles; until it exists the report shows the friendly empty state.
- The old `reports` table is no longer written. It is kept (empty going forward) until the owner confirms it can be dropped.
- Razorpay is not live. The `PaymentProvider` for it is written and unexercised against the real service.
- Email is logged to the console unless `RESEND_API_KEY` is set.
- Real mobile browsers (iPhone Safari, Android Chrome) were not available; the mobile checks use Playwright's phone emulation.
