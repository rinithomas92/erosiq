import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { psql, readCode } from './helpers';

// ErosShield, end to end, in every theme at desktop and phone width: the explainer, the contact step (with a wrong-code error),
// the selfie consent and camera screens, the Passed screen, and the Needs Review screen with an appeal. Each screen must paint
// the theme, have no serious or critical accessibility issue (contrast included) and no sideways scroll. The liveness verdict is
// sent with the dev-only button (a headless browser has no face), which exercises the same server path as the real camera.
// Needs the local database and `pnpm db:demo` (it signs in as the demo person Sam, who starts unverified, and resets Sam's
// ErosShield state before each run). One run at a time: `--workers=1`.

test.skip(!process.env.DATABASE_URL && !process.env.CI, 'needs the local database (pnpm db:up, pnpm db:demo)');
test.describe.configure({ mode: 'serial' });

const THEMES = ['sweetheart', 'plush-picnic', 'rainy-cafe', 'golden-boardwalk', 'cloud-nine', 'moonlit', 'velvet-rose'] as const;
const SIZES = [
  { name: '1440', width: 1440, height: 900 },
  { name: '375', width: 375, height: 812 },
] as const;
const SAM = 'sam@demo.erosiq.local';
const PASSWORD = 'ErosIQ-demo-2026';
const WHO = `(select id from "user" where email = '${SAM}')`;

function resetSam(theme: string) {
  psql(`delete from shield_review_cases where user_id = ${WHO}; delete from shield_appeals where user_id = ${WHO}; delete from shield_attempts where user_id = ${WHO};
        delete from shield_otp_challenges where user_id = ${WHO}; delete from shield_liveness_challenges where user_id = ${WHO};
        delete from shield_profiles where user_id = ${WHO}; delete from rate_limit where key like 'shield-%';
        update "user" set theme = '${theme}' where email = '${SAM}'`);
}

async function check(page: Page, where: string, theme: string) {
  await page.waitForTimeout(700);
  expect(await page.locator('html').getAttribute('data-theme'), `${where} paints ${theme}`).toBe(theme);
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  const bad = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`), `${where} accessibility`).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${where} sideways scroll`).toBeLessThanOrEqual(0);
}

async function readPhoneCode(digits: string): Promise<string> {
  const file = path.join(process.cwd(), '.scratch', 'shield-otp', `${digits}.json`);
  for (let i = 0; i < 100; i++) {
    try {
      const j = JSON.parse(await readFile(file, 'utf8')) as { code: string };
      await rm(file);
      return j.code;
    } catch {
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  throw new Error('no phone code was written');
}

async function signInSam(page: Page) {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(SAM);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/sign-in/);
}

for (const theme of THEMES) {
  for (const size of SIZES) {
    test.describe(`ErosShield · ${theme} at ${size.name}`, () => {
      test.use({
        viewport: { width: size.width, height: size.height },
        storageState: { cookies: [{ name: 'erosiq-theme', value: theme, domain: 'localhost', path: '/', expires: -1, httpOnly: false, secure: false, sameSite: 'Lax' }], origins: [] },
      });

      test('explainer, codes, selfie, passed, then needs review and an appeal', async ({ page }) => {
        test.setTimeout(420_000);
        resetSam(theme);

        await page.goto('/shield');
        await expect(page.getByRole('heading', { name: 'ErosShield', level: 1 })).toBeVisible();
        await expect(page.getByText('does not guarantee someone')).toBeVisible();
        await check(page, '/shield', theme);

        await signInSam(page);
        // The gate: an unverified person cannot open the assessment.
        await page.goto('/assessment');
        await expect(page).toHaveURL(/\/shield\/verify\/contact$/);
        await check(page, 'contact', theme);

        // Phone: a wrong code shows a fixable error; the right one confirms.
        const digits = `98${Math.floor(10_000_000 + Math.random() * 89_999_999)}`;
        await page.getByLabel('Phone number').fill(digits);
        await page.getByRole('button', { name: 'Send code' }).first().click();
        const phoneCode = await readPhoneCode(`91${digits}`);
        await page.getByLabel('Enter the 6-digit code').fill(phoneCode === '000000' ? '111111' : '000000');
        await page.getByRole('button', { name: 'Check code' }).click();
        await expect(page.locator('main [role="alert"]')).toContainText('isn’t right');
        await check(page, 'wrong code', theme);
        await page.getByLabel('Enter the 6-digit code').fill(phoneCode);
        await page.getByRole('button', { name: 'Check code' }).click();
        await expect(page.getByText('Phone confirmed')).toBeVisible();

        // Email.
        await page.getByRole('button', { name: 'Send code' }).click();
        await page.getByLabel('Enter the 6-digit code').fill(await readCode(SAM));
        await page.getByRole('button', { name: 'Check code' }).click();
        await expect(page).toHaveURL(/\/shield\/verify\/selfie$/);

        // Selfie: consent first, then the camera screen, then the dev verdict.
        await check(page, 'selfie consent', theme);
        await page.getByRole('checkbox').check();
        await page.getByRole('button', { name: 'Agree and open my camera' }).click();
        await expect(page.getByRole('button', { name: 'Open my camera' })).toBeVisible();
        await check(page, 'selfie camera', theme);
        await page.getByRole('button', { name: 'Dev only: send a passing result' }).click();
        await expect(page).toHaveURL(/\/shield\/status$/);
        await expect(page.getByRole('heading', { name: 'You’re verified' })).toBeVisible();
        await check(page, 'passed', theme);

        // Unlocked: the assessment opens.
        await page.goto('/assessment');
        await expect(page).not.toHaveURL(/shield/);

        // Needs Review: no camera, then an appeal.
        psql(`delete from shield_review_cases where user_id = ${WHO};
              update shield_profiles set level = 'IN_PROGRESS', liveness_passed_at = null, passed_at = null, selfie_consent_at = now() where user_id = ${WHO};
              delete from shield_attempts where user_id = ${WHO}`);
        await page.goto('/shield/verify/selfie');
        await page.getByRole('button', { name: 'I can’t use a camera' }).click();
        await expect(page).toHaveURL(/\/shield\/status$/);
        await expect(page.getByRole('heading', { name: 'We’d like to take a closer look' })).toBeVisible();
        await check(page, 'needs review', theme);
        await page.getByLabel('Your note to the reviewer').fill('My laptop has no camera, so I could not do the live check.');
        await page.getByRole('button', { name: 'Send appeal' }).click();
        await expect(page.getByText('A reviewer will look at your account')).toBeVisible();
        await check(page, 'appeal sent', theme);
      });
    });
  }
}
