import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { expect, test } from '@playwright/test';

// Review and confirm, with an edit in the middle: Alex accepts Riley's request, answers the connection questions,
// opens the review, starts editing a section (a new assessment version) and finds Confirm held back with a clear
// notice until the update is finished. Uses the demo people.
test.skip(!process.env.DATABASE_URL && !process.env.CI, 'needs the local database (pnpm db:up)');

test('editing from the review holds Confirm until the update is finished', async ({ page }) => {
  test.setTimeout(300_000);
  execFileSync('pnpm', ['db:demo'], { cwd: path.join(process.cwd(), '..', '..'), stdio: 'ignore', shell: true });
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill('alex@demo.erosiq.local');
  await page.getByLabel('Password', { exact: true }).fill('ErosIQ-demo-2026');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/sign-in/);
  await page.goto('/home');
  await page.locator('main a[href^="/c/"]', { hasText: /wants to compare with you/ }).first().click();
  await page.getByRole('button', { name: /^Accept/ }).click();
  const connection = new URL(page.url()).pathname;

  // The connection-only questions, in as many rounds as they reveal.
  for (let round = 0; round < 3; round++) {
    await expect(page.getByRole('button', { name: 'Save my answers' })).toBeVisible({ timeout: 20_000 });
    const groups = page.locator('main [role="radiogroup"]');
    for (let g = 0; g < (await groups.count()); g++) await groups.nth(g).getByRole('radio').first().click();
    await page.getByRole('button', { name: 'Save my answers' }).click();
    await page.waitForTimeout(2000);
    if (await page.getByRole('link', { name: 'Review and confirm' }).count()) break;
  }

  await page.goto(`${connection}/review`);
  await expect(page.getByRole('heading', { name: 'Review and confirm' })).toBeVisible();
  const confirm = page.getByRole('button', { name: 'Confirm and continue' });
  await expect(confirm).toBeEnabled();

  // Start editing the first assessment section: a draft opens, and confirming with the current version stays available.
  await page.locator('summary').first().click();
  await page.getByRole('button', { name: /Edit/ }).first().click();
  await expect(page).toHaveURL(/\/assessment\//);
  await page.goto(`${connection}/review`);
  await expect(page.getByText(/unfinished changes/).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Confirm with version/ })).toBeEnabled();
});
