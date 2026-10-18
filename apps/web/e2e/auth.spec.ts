// Milestone 3 identity flow against a production build and the local database (architecture: "End to end").
import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

test.describe.configure({ mode: 'serial' });
test.skip(!process.env.DATABASE_URL && !process.env.CI, 'needs the local database (pnpm db:up)');

const MAIL_DIR = path.join(process.cwd(), '.scratch', 'mail');
const newEmail = (tag: string) => `e2e-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@test.erosiq.local`;

async function readCode(email: string): Promise<string> {
  const file = path.join(MAIL_DIR, `${email}.json`);
  for (let i = 0; i < 50; i++) {
    try {
      const mail = JSON.parse(await readFile(file, 'utf8')) as { text: string };
      const m = /code is (\d{6})/.exec(mail.text);
      if (m) {
        await rm(file);
        return m[1]!;
      }
    } catch {
      // not written yet
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`no code emailed to ${email}`);
}

async function typeCode(page: Page, code: string) {
  await page.getByLabel('Digit 1').fill(code[0]!);
  for (let i = 1; i < 6; i++) await page.getByLabel(`Digit ${i + 1}`).fill(code[i]!);
}

async function signIn(page: Page, email: string) {
  await page.goto('/auth');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(page.getByRole('heading', { name: 'Enter the code' })).toBeVisible();
  await typeCode(page, await readCode(email));
  await page.getByRole('button', { name: 'Verify and continue' }).click();
}

async function fillProfile(page: Page, dob: [string, string, string]) {
  await expect(page.getByRole('heading', { name: 'Tell us a little about you' })).toBeVisible();
  await page.getByLabel('First name').fill('Alex');
  await page.getByLabel('Day').fill(dob[0]);
  await page.getByLabel('Month').fill(dob[1]);
  await page.getByLabel('Year').fill(dob[2]);
  await page.getByLabel('Gender').selectOption({ label: 'Non-binary' });
  await page.getByLabel('What are you hoping for?').selectOption({ label: 'Not sure yet' });
  await page.getByRole('radio', { name: 'Illustration 3' }).click();
  await page.getByRole('button', { name: 'Save and continue' }).click();
}

test('signed-out visitors are sent to sign in', async ({ page }) => {
  for (const p of ['/home', '/welcome/profile', '/settings']) {
    await page.goto(p);
    await expect(page).toHaveURL(/\/auth$/);
  }
});

test('a wrong code says how many tries are left', async ({ page }) => {
  const email = newEmail('wrong');
  await page.goto('/auth');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send code' }).click();
  const real = await readCode(email);
  await typeCode(page, real === '000000' ? '111111' : '000000');
  await page.getByRole('button', { name: 'Verify and continue' }).click();
  await expect(page.getByText('That code didn’t match. 2 tries left.')).toBeVisible();
});

test('sign up, set up a profile, get an ErosIQ ID, sign out and back in', async ({ page }) => {
  const email = newEmail('adult');
  await signIn(page, email);
  await expect(page).toHaveURL(/\/welcome\/profile$/);
  await expect(page.getByText('people you invite see your first name and picture')).toBeVisible();
  await fillProfile(page, ['1', '4', '1995']);

  await expect(page).toHaveURL(/\/welcome\/next$/);
  await expect(page.getByRole('heading', { name: 'Where would you like to start, Alex?' })).toBeVisible();
  await page.getByRole('link', { name: 'Skip for now — go to my home' }).click();

  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole('heading', { name: 'Hi Alex' })).toBeVisible();
  const chip = page.getByRole('button', { name: /^Copy your ErosIQ ID/ }).first();
  await expect(chip).toHaveText(/^ER-[0-9A-HJKMNP-TV-Z]{5}$/);
  const id = (await chip.textContent())!;

  await page.goto('/settings');
  await expect(page.getByText(email)).toBeVisible();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/home');
  await expect(page).toHaveURL(/\/auth$/);

  // Returning person: straight home, same ID.
  await signIn(page, email);
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole('button', { name: /^Copy your ErosIQ ID/ }).first()).toHaveText(id);
});

test('under-18s are turned away and nothing is kept', async ({ page }) => {
  const email = newEmail('minor');
  await signIn(page, email);
  const year = String(new Date().getFullYear() - 16);
  await fillProfile(page, ['1', '1', year]);
  await expect(page.getByRole('heading', { name: 'ErosIQ is for people 18 and over' })).toBeVisible();
  await expect(page.getByText('we haven’t kept anything you entered on this page')).toBeVisible();
  // The sign-in account was deleted: the session no longer works.
  await page.goto('/home');
  await expect(page).toHaveURL(/\/auth$/);
});

for (const scheme of ['light', 'dark'] as const) {
  test(`identity screens have no axe violations (${scheme})`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.emulateMedia({ colorScheme: scheme });
    const axe = async (where: string) => {
      await page.waitForTimeout(600);
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
      expect(r.violations.map((v) => `${where} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 2).join(' | ')}`)).toEqual([]);
    };
    await page.goto('/auth');
    await axe('auth');
    const email = newEmail(`axe-${scheme}`);
    await signIn(page, email);
    await expect(page).toHaveURL(/\/welcome\/profile$/);
    await axe('profile');
    await fillProfile(page, ['2', '2', '1992']);
    await expect(page).toHaveURL(/\/welcome\/next$/);
    await axe('next');
    await page.goto('/home');
    await axe('home');
    await page.goto('/settings');
    await axe('settings');
  });
}
