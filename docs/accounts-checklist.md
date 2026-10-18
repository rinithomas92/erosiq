# Accounts and keys checklist

Nothing here blocks local development: the app runs on local Postgres (Docker), with emails logged to the
console and payments in test mode. Create these accounts when the matching milestone needs them, then paste
the keys into `apps/web/.env` (local) and Vercel's environment variables (Preview and Production separately).
Never commit keys.

| When | Service | Create | Paste into |
| --- | --- | --- | --- |
| Now (local dev) | **Docker Desktop** | Already installed. It needs to start cleanly (see README "Docker won't start"). | — |
| Before first deploy | **GitHub** | A private repository; push `main`. CI runs on every PR. | — |
| Before first deploy | **Vercel** (Hobby, then Pro before the first paid sale) | Import the repo; root directory `apps/web`; Node 22; function region `sin1`. | All variables from `.env.example` except `DATABASE_URL_OWNER` |
| Before first deploy | **Neon** (Free, region `aws-ap-southeast-1` Singapore, Postgres 17) | A project. Run `0001_security.sql` through `pnpm db:migrate` with the owner connection; then set passwords for `erosiq_app`, `erosiq_system`, `erosiq_auth` (the migrate script does this from their URLs). Install the Neon–Vercel integration for a branch per PR. | `DATABASE_URL` (pooled host), `DATABASE_URL_SYSTEM`, `DATABASE_URL_AUTH`; owner URL only in GitHub Actions secrets |
| Milestone 3 | **Google Cloud** OAuth client (Web) | Consent screen + OAuth client. Redirect URIs: `http://localhost:3000/api/auth/callback/google` and the production equivalent. | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| Milestone 3 | **Resend** | Account + API key; verify the sending domain once bought. | `RESEND_API_KEY`, `EMAIL_FROM` |
| Milestone 3 | **Cloudflare R2** | A private bucket `erosiq-avatars` and an API token scoped to it. | `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` |
| Milestone 3 | Secrets you generate | `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`, once each. | `BETTER_AUTH_SECRET`, `INVITE_COOKIE_SECRET`, `FIELD_ENCRYPTION_KEY_V1`, `CRON_SECRET` |
| Milestone 6 | **Razorpay** (test mode first) | Account; API keys; a webhook to `/api/webhooks/razorpay` for `order.paid` and `payment.captured`. Live mode needs a registered business (KYC). | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID` |
| Milestone 7 | **Sentry** (Developer plan) | A Next.js project with PII scrubbing on. | `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN` |
| Milestone 7 | **UptimeRobot** (or similar) | A check on `/api/health` every 5 minutes. | — |
| Milestone 7 | **Vercel Cron** | Nothing to create: `apps/web/vercel.json` schedules the jobs. Set `CRON_SECRET` in Vercel. | `CRON_SECRET` |
| Milestone 7 | **Backups** | A second private R2 bucket for backups and an API token for it; an `age` key pair (keep the private key offline). | GitHub secrets: `DATABASE_URL_OWNER`, `BACKUP_AGE_RECIPIENT`, `BACKUP_R2_BUCKET`, `BACKUP_R2_ACCESS_KEY_ID`, `BACKUP_R2_SECRET_ACCESS_KEY`, `BACKUP_R2_ENDPOINT` |
| Milestone 7 | **Admin access** | After your first sign-in, set your role: `update "user" set role = 'admin' where email = '<you>';` (owner connection). | — |
| Before closed beta | **Domain** `erosiq.app` | Buy it; point it to Vercel; verify it in Resend. | `NEXT_PUBLIC_APP_URL`, `BETTER_AUTH_URL` |
| Before public launch | **MSG91** + DLT registration | Business entity, DLT entity and sender ID, OTP template. | `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID`, `MSG91_SENDER_ID` |

Also needed from you (not accounts):

- Final `erosiq-favicon.svg`, `erosiq-app-icon.svg` and `erosiq-mark-*.svg` from the ErosIQ-Final-Logos kit (D-002).
- The full PRD v1.0 in the docs folder (D-017).
- Answers to the open content questions in `docs/decisions.md` (D-003, D-004, D-006).
- A lawyer's review of the privacy notice and terms before the closed beta.
