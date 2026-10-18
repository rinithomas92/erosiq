// Milestone 5 with two real people: invite link → accept after sign-up → both finish → both see the same
// free Compatibility Map (technical architecture - mvp.md, Build plan step 5).
import { expect, test, type Page } from '@playwright/test';
import { completeAssessment, expectNoAxeViolations, fillProfile, newEmail, signIn } from './helpers';

test.skip(!process.env.DATABASE_URL && !process.env.CI, 'needs the local database (pnpm db:up)');

/** Section 17 and the other person's questions: answer every group, save, repeat if more appear (10.4/10.5). */
async function answerConnectionQuestions(page: Page) {
  for (let round = 0; round < 3; round++) {
    const groups = page.locator('main [role="radiogroup"]');
    const n = await groups.count();
    if (!n) return;
    for (let g = 0; g < n; g++) await groups.nth(g).getByRole('radio').first().click();
    await page.getByRole('button', { name: 'Save my answers' }).click();
    // Either the page refreshes with any newly revealed questions, or (last answer) turns into the map.
    await expect(page.getByRole('button', { name: 'Saving…' })).toHaveCount(0, { timeout: 20_000 });
    await page.waitForLoadState('networkidle');
    if (!(await page.getByRole('button', { name: 'Save my answers' }).count())) return;
  }
}

test('invite, accept, both finish, both see the map', async ({ browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'one full two-person run is enough');
  test.setTimeout(900_000);
  const inviter = await (await browser.newContext()).newPage();
  const invitee = await (await browser.newContext()).newPage();

  await signIn(inviter, newEmail('inviter'));
  await fillProfile(inviter, ['5', '5', '1991'], 'Something long-term');
  await inviter.goto('/home');
  await inviter.getByRole('button', { name: 'Invite someone' }).first().click();
  await inviter.getByLabel('Their first name (optional)').fill('Jamie');
  await inviter.getByRole('button', { name: 'Create my private link' }).click();
  const link = (await inviter.getByRole('dialog').locator('span.font-mono').textContent())!.trim();
  expect(link).toMatch(/\/i\/[A-Za-z0-9_-]{20,}$/);
  await inviter.getByRole('button', { name: 'Done' }).click();
  await expect(inviter.getByRole('heading', { name: 'Waiting for Jamie to join' })).toBeVisible();
  await expectNoAxeViolations(inviter, 'connection waiting');

  // The invitee reads the landing before signing up, then comes back to it after.
  await invitee.goto(new URL(link).pathname);
  await expect(invitee.getByRole('heading', { name: 'Alex invited you to compare compatibility' })).toBeVisible();
  await expectNoAxeViolations(invitee, 'invite landing');
  await invitee.getByRole('button', { name: 'Accept and sign in' }).click();
  await expect(invitee).toHaveURL(/\/auth$/);
  await expect(invitee.getByText('You’re joining Alex’s invitation.')).toBeVisible();
  await signIn(invitee, newEmail('invitee'));
  await fillProfile(invitee, ['6', '6', '1992'], 'Something long-term');
  await expect(invitee).toHaveURL(/\/i\//);
  await invitee.getByRole('button', { name: 'Accept and continue' }).click();
  await expect(invitee).toHaveURL(/\/c\/[0-9a-f-]{36}$/);
  const connection = new URL(invitee.url()).pathname;

  // The link is single use.
  const third = await (await browser.newContext()).newPage();
  await third.goto(new URL(link).pathname);
  await expect(third.getByRole('heading', { name: 'This invitation isn’t available' })).toBeVisible();

  await completeAssessment(invitee);
  await invitee.goto(connection);
  await answerConnectionQuestions(invitee);
  await expectNoAxeViolations(invitee, 'your part');

  await completeAssessment(inviter);
  await inviter.goto(connection);
  await answerConnectionQuestions(inviter);

  for (const p of [inviter, invitee]) {
    await p.goto(connection);
    await expect(p.getByRole('heading', { name: 'Overall compatibility' })).toBeVisible({ timeout: 20_000 });
    await expect(p.getByRole('heading', { name: 'Six dimensions' })).toBeVisible();
    await expect(p.locator('main').getByText(/\d\s?%/)).toHaveCount(0); // bands only, never a percentage
  }
  await expectNoAxeViolations(inviter, 'map');
  await inviter.goto('/home');
  await expect(inviter.getByText('Compatibility Map ready · reports locked')).toBeVisible();
});
