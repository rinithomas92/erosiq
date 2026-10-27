// Milestone 3 identity flow against a production build and the local database (architecture: "End to end").
import { expect, test } from '@playwright/test';
import { expectNoAxeViolations, fillProfile, newEmail, readCode, signIn, typeCode, THEME_IDS_E2E, themeState } from './helpers';

test.describe.configure({ mode: 'serial' });
test.skip(!process.env.DATABASE_URL && !process.env.CI, 'needs the local database (pnpm db:up)');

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

test('a code typed quickly from the first box, or a gap filled later, keeps every digit in place', async ({ page }) => {
  const email = newEmail('fast');
  await page.goto('/auth');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send code' }).click();
  const code = await readCode(email);
  await page.getByLabel('Digit 1').click();
  await page.keyboard.type(code.slice(0, 3)); // no delay between keys
  await page.getByLabel('Digit 5').fill(code[4]!); // skip a box, fill it afterwards
  await page.getByLabel('Digit 6').fill(code[5]!);
  await page.getByLabel('Digit 4').fill(code[3]!);
  for (let i = 0; i < 6; i++) await expect(page.getByLabel(`Digit ${i + 1}`)).toHaveValue(code[i]!);
  await page.getByRole('button', { name: 'Verify and continue' }).click();
  await expect(page).toHaveURL(/\/welcome\/profile$/);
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

for (const scheme of THEME_IDS_E2E) {
  test(`identity screens have no axe violations (${scheme})`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.context().addCookies(themeState(scheme).cookies);
    const axe = (where: string) => expectNoAxeViolations(page, where);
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
