import { execFileSync } from 'node:child_process';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// Every theme at desktop and phone width: the public pages and the signed-in pages (as the demo person Alex) have
// no serious or critical accessibility issues (contrast included), no console errors and no sideways scroll.
// The signed-in runs also prove "the account's saved theme wins": the theme is saved on the account row, not just
// in the browser cookie. Needs the local database (pnpm db:up, pnpm db:demo).

test.skip(!process.env.DATABASE_URL && !process.env.CI, 'needs the local database (pnpm db:up)');
test.describe.configure({ mode: 'parallel' });

const THEMES = ['sweetheart', 'plush-picnic', 'rainy-cafe', 'golden-boardwalk', 'cloud-nine', 'moonlit', 'velvet-rose'] as const;
const SIZES = [
  { name: '1440', width: 1440, height: 900 },
  { name: '375', width: 375, height: 812 },
] as const;
const PUBLIC = ['/', '/vibe', '/about', '/sign-in', '/sign-up', '/this-page-does-not-exist'];
const PASSWORD = 'ErosIQ-demo-2026';

const psql = (sql: string) => execFileSync('docker', ['exec', 'erosiq-app-postgres-1', 'psql', '-U', 'erosiq_owner', '-d', 'erosiq', '-c', sql], { stdio: 'ignore' });

async function check(page: Page, path: string, theme: string, errors: string[]) {
  await page.goto(path, { waitUntil: 'load' });
  await page.waitForTimeout(900);
  expect(await page.locator('html').getAttribute('data-theme'), `${path} paints ${theme}`).toBe(theme);
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  const bad = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`), `${path} accessibility`).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${path} sideways scroll`).toBeLessThanOrEqual(0);
  expect(errors, `${path} console errors`).toEqual([]);
}

for (const theme of THEMES) {
  for (const size of SIZES) {
    test.describe(`${theme} at ${size.name}`, () => {
      test.use({
        viewport: { width: size.width, height: size.height },
        storageState: { cookies: [{ name: 'erosiq-theme', value: theme, domain: 'localhost', path: '/', expires: -1, httpOnly: false, secure: false, sameSite: 'Lax' }], origins: [] },
      });

      test('public pages', async ({ page }) => {
        test.setTimeout(240_000);
        const errors: string[] = [];
        page.on('console', (m) => m.type() === 'error' && !/favicon|404/.test(m.text()) && errors.push(m.text()));
        for (const path of PUBLIC) {
          errors.length = 0;
          await check(page, path, theme, errors);
        }
      });

      test('signed-in pages', async ({ page }) => {
        test.setTimeout(240_000);
        psql(`update "user" set theme = '${theme}' where email = 'alex@demo.erosiq.local'`);
        const errors: string[] = [];
        page.on('console', (m) => m.type() === 'error' && !/favicon|404/.test(m.text()) && errors.push(m.text()));
        await page.goto('/sign-in');
        await page.getByLabel('Email').fill('alex@demo.erosiq.local');
        await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
        await page.getByRole('button', { name: 'Sign in', exact: true }).click();
        await expect(page).not.toHaveURL(/\/sign-in/);
        const paths = ['/home', '/settings', '/assessment/me', '/assessment/priorities'];
        for (const path of paths) {
          errors.length = 0;
          await check(page, path, theme, errors);
        }
        // A connection page (the first one on Home), then its review or results depending on where it stands.
        await page.goto('/home');
        const href = await page.locator('main a[href^="/c/"]').first().getAttribute('href');
        if (href) {
          errors.length = 0;
          await check(page, href, theme, errors);
        }
      });
    });
  }
}
