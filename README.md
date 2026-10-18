# ErosIQ

A private compatibility assessment for two people who already know each other. See `CLAUDE.md` for the
product rules, the doc map and the layer rules; `docs/decisions.md` for every resolved ambiguity; and
`docs/accounts-checklist.md` for the external accounts each milestone needs.

## Run it locally

Needs Node 22+, pnpm 12 (`npm i -g pnpm@12.11.2` or `corepack enable`) and Docker Desktop.

```bash
pnpm install
cp apps/web/.env.example apps/web/.env   # local values work as-is
pnpm db:up                              # Postgres 17 on localhost:54329
pnpm db:migrate && pnpm db:seed
pnpm dev                                # http://localhost:3000 and /design
```

Checks: `pnpm typecheck`, `pnpm lint`, `pnpm test` (unit), `pnpm test:db` (RLS and triggers; needs the
database), `pnpm build && pnpm test:e2e` (Playwright smoke + axe). `SCREENSHOTS=1 pnpm test:e2e` writes
full-page screenshots at 390 and 1280px in both themes to `apps/web/e2e/screenshots/`.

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
