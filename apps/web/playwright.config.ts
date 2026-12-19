import { config as loadEnv } from 'dotenv';
import { defineConfig, devices } from '@playwright/test';

loadEnv({ quiet: true });

// Smoke + accessibility on the built app. Screenshot runs (390/1280 × light/dark) use SCREENSHOTS=1.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: 2,
  timeout: 120_000,
  // A cold production server answers the first requests slowly.
  expect: { timeout: 30_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['html', { open: 'never' }], ['list']] : 'list',
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3100',
    trace: 'retain-on-failure',
    // A stale selector fails in half a minute instead of eating the whole test timeout.
    actionTimeout: 30_000,
    // A returning visitor: the first-visit "Choose your vibe" gate is skipped by the saved theme cookie.
    storageState: { cookies: [{ name: 'erosiq-theme', value: 'sweetheart', domain: new URL(process.env.E2E_BASE_URL ?? 'http://localhost:3100').hostname, path: '/', expires: -1, httpOnly: false, secure: false, sameSite: 'Lax' }], origins: [] },
  },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
  ],
  // E2E_BASE_URL points the run at a server that is already up (for example `next dev` on 3200); no server is started.
  webServer: process.env.E2E_BASE_URL ? undefined : {
    command: 'pnpm exec next start -p 3100',
    url: 'http://localhost:3100',
    reuseExistingServer: !process.env.CI,
    env: { ENABLE_DESIGN_PAGE: 'true', E2E_TESTING: '1', SHIELD_HASH_KEY: 'e2e-only-shield-hash-key',  PAYMENTS_MODE: 'mock', MOCK_PAYMENT_DELAY_MS: '3000', BETTER_AUTH_URL: 'http://localhost:3100', NEXT_PUBLIC_APP_URL: 'http://localhost:3100' },
    timeout: 120_000,
  },
});
