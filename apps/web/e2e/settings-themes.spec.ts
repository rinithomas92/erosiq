import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';

// Settings controls in each theme (Cloud nine and Golden boardwalk are skipped for now by request): the theme link
// opens "Choose your vibe", the Decorations setting changes the page, and the data download answers. Demo person Alex.
test.skip(!process.env.DATABASE_URL && !process.env.CI, 'needs the local database (pnpm db:up)');
test.describe.configure({ mode: 'serial' });

const THEMES = ['sweetheart', 'plush-picnic', 'rainy-cafe', 'moonlit', 'velvet-rose'] as const;
const psql = (sql: string) => execFileSync('docker', ['exec', 'erosiq-app-postgres-1', 'psql', '-U', 'erosiq_owner', '-d', 'erosiq', '-c', sql], { stdio: 'ignore' });

for (const theme of THEMES) {
  test(`settings in ${theme}`, async ({ page }) => {
    test.setTimeout(180_000);
    psql(`update "user" set theme = '${theme}' where email = 'alex@demo.erosiq.local'`);
    await page.context().addCookies([{ name: 'erosiq-theme', value: theme, domain: 'localhost', path: '/', expires: -1, httpOnly: false, secure: false, sameSite: 'Lax' }]);
    await page.goto('/sign-in');
    await page.getByLabel('Email').fill('alex@demo.erosiq.local');
    await page.getByLabel('Password', { exact: true }).fill('ErosIQ-demo-2026');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).not.toHaveURL(/\/sign-in/);

    await page.goto('/settings');
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    // Decorations: Off removes the art, Full brings it back.
    await page.getByRole('radio', { name: 'Off', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-decor', 'off');
    await page.getByRole('radio', { name: 'Full', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-decor', 'full');
    // The data download answers with a file.
    const dl = await page.request.get('/api/me/export');
    expect(dl.status()).toBe(200);
    // The theme link opens the picker.
    await page.getByRole('link', { name: 'Choose your vibe' }).last().click();
    await expect(page).toHaveURL(/\/vibe/);
    await expect(page.getByRole('heading', { name: 'Choose your vibe' })).toBeVisible();
  });
}
