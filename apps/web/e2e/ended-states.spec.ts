import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Every ending of a connection has a screen with a way onward and no error: failed (with a retry), declined,
// cancelled and expired. The demo connection is moved through the states directly in the database.
test.skip(!process.env.DATABASE_URL && !process.env.CI, 'needs the local database (pnpm db:up)');

const psql = (sql: string) => execFileSync('docker', ['exec', 'erosiq-app-postgres-1', 'psql', '-U', 'erosiq_owner', '-d', 'erosiq', '-c', `set session_replication_role = replica; ${sql}`], { stdio: 'ignore' });

test('failed, declined, cancelled and expired connections all render with a way onward', async ({ page }) => {
  test.setTimeout(240_000);
  execFileSync('pnpm', ['db:demo'], { cwd: path.join(process.cwd(), '..', '..'), stdio: 'ignore', shell: true });
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill('alex@demo.erosiq.local');
  await page.getByLabel('Password', { exact: true }).fill('ErosIQ-demo-2026');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/sign-in/);
  await page.goto('/home');
  const href = (await page.locator('main a[href^="/c/"]', { hasText: /Jamie/ }).first().getAttribute('href'))!;
  const id = href.split('/c/')[1]!;

  for (const [state, expectText] of [
    ['FAILED', /Something went wrong|went wrong|try again|Try again/i],
    ['DECLINED', /chose not to take part/],
    ['CANCELLED', /no longer available/],
    ['EXPIRED', /no longer available/],
  ] as const) {
    psql(`update sessions set state = '${state}' where id = '${id}'`);
    await page.goto(href);
    await expect(page.getByRole('main')).toContainText(expectText);
    await expect(page.getByRole('link', { name: /All connections/ })).toBeVisible();
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id), `${state} accessibility`).toEqual([]);
    await page.goto('/home');
    await expect(page.getByText(/CS-\d{4,}/).first()).toBeVisible();
    await expect(page.getByRole('main')).not.toContainText(/application error|something went wrong while/i);
  }
  psql(`update sessions set state = 'RESULTS_READY' where id = '${id}'`);
});
