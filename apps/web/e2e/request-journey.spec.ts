import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { expect, test } from '@playwright/test';

// The ErosIQ ID route into a connection: a request is waiting for Alex on Home; accepting it lands on the same
// connection page with the step tracker and a clear next action (no dead end). Uses the demo people.
test.skip(!process.env.DATABASE_URL && !process.env.CI, 'needs the local database (pnpm db:up)');

test('accepting a request by ErosIQ ID lands on the tracked connection page', async ({ page }) => {
  test.setTimeout(240_000);
  execFileSync('pnpm', ['db:demo'], { cwd: path.join(process.cwd(), '..', '..'), stdio: 'ignore', shell: true });
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill('alex@demo.erosiq.local');
  await page.getByLabel('Password', { exact: true }).fill('ErosIQ-demo-2026');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/sign-in/);
  await page.goto('/home');
  await expect(page.getByText(/CS-\d{4,}/).first()).toBeVisible();
  // Open the request card and accept it.
  await page.locator('main a[href^="/c/"]', { hasText: /wants to compare with you/ }).first().click();
  await page.getByRole('button', { name: /^Accept/ }).click();
  await expect(page.getByRole('navigation', { name: 'Where this connection is' })).toBeVisible();
  await expect(page.getByText('Invite accepted')).toBeVisible();
});
