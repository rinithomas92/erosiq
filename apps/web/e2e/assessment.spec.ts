// Milestone 4: the whole assessment in a real browser against a production build and the local database
// (technical architecture - mvp.md, Build plan step 4): autosave, branching, the sensitive notice,
// needs and boundaries, custom questions, priorities with confirmation, submit and a new version.
import { expect, test, type Page } from '@playwright/test';
import { expectNoAxeViolations, fillProfile, newEmail, signIn } from './helpers';

test.skip(!process.env.DATABASE_URL && !process.env.CI, 'needs the local database (pnpm db:up)');

const PARTS = ['intellectual', 'psychological', 'intimacy', 'values', 'conflict', 'spiritual', 'needs'] as const;

/** Answers every radio group on the screen with its third option (or last), or ticks the first checkbox. */
async function answerScreen(page: Page) {
  const groups = page.locator('main [role="radiogroup"]');
  const n = await groups.count();
  if (n > 0) {
    for (let g = 0; g < n; g++) {
      const radios = groups.nth(g).getByRole('radio');
      await radios.nth(Math.min(2, (await radios.count()) - 1)).click();
    }
    return;
  }
  await page.locator('main').getByRole('checkbox').first().click();
}

async function answerPart(page: Page, slug: string, axe: boolean) {
  for (let i = 1; i < 80; i++) {
    await expect(page).toHaveURL(new RegExp(`/assessment/${slug}/(\\d+|done|boundaries)$`));
    if (/\/(done|boundaries)$/.test(page.url())) return;
    if (axe && i === 1) await expectNoAxeViolations(page, `${slug} question`);
    await answerScreen(page);
    const before = page.url();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await page.waitForURL((u) => u.toString() !== before);
  }
  throw new Error(`${slug}: too many questions`);
}

test('complete the assessment, then start a new version', async ({ page }, info) => {
  test.setTimeout(600_000);
  const axe = info.project.name === 'desktop';
  await signIn(page, newEmail('assess'));
  await fillProfile(page, ['3', '3', '1993'], 'Something long-term');
  await expect(page).toHaveURL(/\/welcome\/next$/);

  await page.goto('/assessment');
  await expect(page.getByRole('heading', { name: 'Answer as you are, not as you think you should be.' })).toBeVisible();
  if (axe) await expectNoAxeViolations(page, 'intro');
  await page.getByRole('button', { name: 'Begin' }).click();
  await expect(page).toHaveURL(/\/assessment\/intellectual$/);
  if (axe) await expectNoAxeViolations(page, 'section intro');

  // Autosave survives a reload.
  await page.getByRole('link', { name: 'Start section' }).click();
  await expect(page).toHaveURL(/\/assessment\/intellectual\/1$/);
  await page.getByRole('radio', { name: 'Agree', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
  await page.waitForTimeout(800);
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Agree', exact: true })).toBeChecked();

  for (const slug of PARTS) {
    // A full page load drops anything not yet saved, as closing a tab would: wait for "Saved" first.
    await expect(page.getByRole('status').filter({ hasText: /^Saved$/ })).toBeVisible();
    await page.goto(`/assessment/${slug}`);
    if (slug === 'intimacy') {
      await expect(page.getByRole('heading', { name: 'The next questions are more personal' })).toBeVisible();
      await expect(page.getByText('Your answers are never shown to the other person')).toBeVisible();
      if (axe) await expectNoAxeViolations(page, 'sensitive notice');
      await page.getByRole('link', { name: 'I’m ready' }).click();
    } else {
      await page.getByRole('link', { name: /^(Start|Continue) section$/ }).click();
    }
    await answerPart(page, slug, axe && slug === 'values');
    if (slug !== 'needs') {
      await expect(page.getByRole('heading', { name: /— done$/ })).toBeVisible();
      if (axe && slug === 'intellectual') await expectNoAxeViolations(page, 'section complete');
    }
  }

  // 14 · Needs & non-negotiables
  await expect(page.getByRole('heading', { name: 'What you want — and what you won’t accept' })).toBeVisible();
  const qualities = page.locator('section[aria-labelledby="qualities"] [role="radiogroup"]');
  for (let i = 0; i < (await qualities.count()); i++) await qualities.nth(i).getByRole('radio').nth(2).click();
  await page.getByRole('radiogroup', { name: /^Doesn.t smoke$/ }).getByRole('radio', { name: 'Non-negotiable' }).click();
  await page.locator('section[aria-labelledby="own"] textarea').fill('Patience on hard days');
  await page.getByRole('button', { name: 'Add a question' }).click();
  await page.getByLabel('Your question').fill('Do you want to live abroad one day?');
  await page.getByRole('button', { name: 'Save question' }).click();
  await expect(page.getByText('Do you want to live abroad one day?', { exact: true })).toBeVisible();
  await expect(page.getByText('1 of 5')).toBeVisible();
  if (axe) await expectNoAxeViolations(page, 'needs');
  await page.getByRole('link', { name: 'Save and continue' }).click();

  // 15 · Priorities with the 15.2 review
  await expect(page).toHaveURL(/\/assessment\/priorities$/);
  await page.getByRole('button', { name: 'Finish assessment' }).click();
  await expect(page.getByRole('heading', { name: 'A few things are still needed' })).toBeVisible();
  const ratings = page.getByRole('region', { name: 'How much should each area count in your results?' }).getByRole('radiogroup');
  await expect(ratings).toHaveCount(7);
  for (let i = 0; i < 7; i++) await ratings.nth(i).getByRole('radio', { name: i % 2 ? 'Essential' : 'Important', exact: true }).click();
  await expect(page.getByRole('listitem').filter({ hasText: /^Doesn.t smoke$/ })).toBeVisible();
  await page.getByRole('radio', { name: 'Treat as firm boundaries' }).click();
  await page.getByRole('radio', { name: 'Still accurate' }).click();
  if (axe) await expectNoAxeViolations(page, 'priorities');
  await page.getByRole('button', { name: 'Finish assessment' }).click();

  await expect(page).toHaveURL(/\/assessment\/complete$/);
  await expect(page.getByRole('heading', { name: 'Your compatibility profile is ready' })).toBeVisible();
  await expect(page.getByText('as version 1')).toBeVisible();
  if (axe) await expectNoAxeViolations(page, 'complete');

  await page.goto('/home');
  await expect(page.getByRole('heading', { name: 'Complete · version 1' })).toBeVisible();
  await page.goto('/assessment');
  await expect(page).toHaveURL(/\/assessment\/me$/);
  await expect(page.getByRole('heading', { name: /^Current version 1 · updated/ })).toBeVisible();
  if (axe) await expectNoAxeViolations(page, 'my assessment');

  // Editing creates version 2, copied from version 1; version 1 stays in use.
  await page.getByRole('button', { name: 'Update assessment' }).click();
  await expect(page).toHaveURL(/\/assessment$/);
  await expect(page.getByRole('button', { name: 'Continue where you left off' })).toBeVisible();
  await page.goto('/assessment/intellectual/1');
  await expect(page.getByRole('radio', { name: 'Agree', exact: true })).toBeChecked();
  await page.goto('/assessment/me');
  await expect(page.getByText('You’re editing version 2')).toBeVisible();
});

test('the assessment needs a finished profile and a signed-in user', async ({ page }) => {
  await page.goto('/assessment');
  await expect(page).toHaveURL(/\/auth$/);
  await page.goto('/assessment/values/3');
  await expect(page).toHaveURL(/\/auth$/);
});
