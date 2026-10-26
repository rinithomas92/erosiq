# ErosIQ

A private compatibility assessment for two people who already know each other. See `CLAUDE.md` for the
product rules, the doc map and the layer rules; `docs/decisions.md` for every resolved ambiguity; and
`docs/accounts-checklist.md` for the external accounts each milestone needs.

## Run it locally

Needs Node 22+, pnpm 12 (`npm i -g pnpm@12.11.2` or `corepack enable`), Docker Desktop, and Python 3.10+
(only for the scoring oracle checks).

```bash
pnpm install
pnpm setup:env                          # creates apps/web/.env and generates local secrets
pnpm db:up                              # Postgres 17 in Docker on localhost:54329
pnpm db:migrate && pnpm db:seed         # schema, security rules, questionnaire, scoring versions
pnpm db:demo                            # optional: demo people with a ready map, a request, an admin
pnpm dev                                # http://localhost:3000
```

**Signing in locally.** There is no email service locally: every email (sign-in codes included) is written to
`apps/web/.scratch/mail/<address>.json`. Enter any address at `/auth`, then open that file for the 6-digit code.

**Demo people** (after `pnpm db:demo`): `alex@demo.erosiq.local` (admin; map ready with Jamie; a request from
Riley; `/admin`), `jamie@demo.erosiq.local`, `riley@demo.erosiq.local`, `sam@demo.erosiq.local` (fresh account).
Re-running replaces them.

**Payments locally.** `PAYMENTS_ENABLED=false` (the default) is the closed-beta mode: "Unlock both reports" is
free. Set `PAYMENTS_ENABLED=true` with no Razorpay keys to try the payment path in local test mode
("Pay (test mode)" sends a signed test webhook through the real handler).

**Two people on one computer.** Use a normal and a private window (or two browsers) so each has its own sign-in.

Checks: `pnpm typecheck`, `pnpm lint`, `pnpm test` (unit), `pnpm test:db` (needs the database),
`pnpm golden` / `pnpm test:oracle` (scoring), `pnpm build && pnpm test:e2e` (Playwright, incl. two people from
invite to reports, and axe). `SCREENSHOTS=1 pnpm test:e2e` saves screenshots to `apps/web/e2e/screenshots/`.

## Docker won't start (Windows)

If `docker version` says it can't find `dockerDesktopLinuxEngine`, check
`%LOCALAPPDATA%\Docker\log\host\com.docker.backend.exe.log` for
`initializing Inference manager … remove …\Docker\run\dockerInference: The file cannot be accessed by the system`.
That is a stale socket file left by an earlier crash. The workaround is to **rename, never delete**:

1. Quit Docker Desktop fully (tray icon > Quit).
2. In `%LOCALAPPDATA%\Docker\run\`, rename each stale file by adding `.old` (for example
   `dockerInference` → `dockerInference.old`). Docker creates fresh ones on start; the renamed files can
   be restored by removing `.old`.
3. Start Docker Desktop again and check `docker version`.

Updating Docker Desktop fixes the underlying bug; until then, rename the files each time it happens.

## The couple report and the session bill (local, free)

The couple report, its two PDFs and the Split it / I'll cover it bill are on by default. With `PAYMENTS_MODE=mock` the checkout is a practice page (no money, no account, no key): it delivers a real signed webhook to the real handler, and its "Test switches" fail a payment, delay the webhook, send it twice or walk away. Change the price with `REPORT_PRICE_PAISE` (29900 is ₹299; each half is exactly half, and an odd price rounds the first half up).

### Daily job

```bash
pnpm jobs:daily                         # today
pnpm jobs:daily --now 2026-11-02T00:00:00Z   # pretend it is another moment, to test day 7 and day 30
```

It reconciles open payments, then sweeps half-paid bills: on day 7 after a half is paid it offers the payer "Pay the rest" or "Get my half back"; on day 30 it refunds the half and the bill starts again. It is safe to run any number of times. Nothing runs it for you locally.

**At deploy time**, wire the same command to whatever scheduler you use, once a day: Vercel Cron (the existing `/api/cron/[job]` route already serves `reconcile-payments` and `bill-sweep` with the cron secret), a GitHub Actions schedule that runs `pnpm jobs:daily`, or the host's own cron. No scheduler is set up or needed now.
