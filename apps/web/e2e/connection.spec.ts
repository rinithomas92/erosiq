// Milestone 5 with two real people: invite link → accept after sign-up → both finish → both see the same
// free Compatibility Map (technical architecture - mvp.md, Build plan step 5).
import { expect, test, type Page } from '@playwright/test';
import { completeAssessment, expectNoAxeViolations, fillProfile, newEmail, signIn } from './helpers';

test.skip(!process.env.DATABASE_URL && !process.env.CI, 'needs the local database (pnpm db:up)');

/** Section 17 and the other person's questions: answer every group, save, repeat if more appear (10.4/10.5). */
async function answerConnectionQuestions(page: Page) {
  for (let round = 0; round < 3; round++) {
    // Wait for the form (the page may still be loading); if it never appears there is nothing left to answer.
    const formShown = await page.getByRole('button', { name: 'Save my answers' }).waitFor({ timeout: 15_000 }).then(() => true, () => false);
    if (!formShown) return;
    const groups = page.locator('main [role="radiogroup"]');
    const n = await groups.count();
    if (!n) return;
    for (let g = 0; g < n; g++) await groups.nth(g).getByRole('radio').first().click();
    await page.getByRole('button', { name: 'Save my answers' }).click();
    // Either the page refreshes with any newly revealed questions, or (last answer) turns into the map.
    await expect(page.getByRole('button', { name: 'Saving…' })).toHaveCount(0, { timeout: 20_000 });
    // Not "networkidle": connection pages refresh on a timer, so the network is never quiet for long.
    await page.waitForTimeout(1500);
    if (!(await page.getByRole('button', { name: 'Save my answers' }).count())) return;
  }
}

/** Review and confirm: open the summary from the connection page and confirm it. */
async function reviewAndConfirm(page: Page, connection: string) {
  await page.goto(connection);
  await page.getByRole('link', { name: 'Review and confirm' }).first().click();
  await expect(page.getByRole('heading', { name: 'Review and confirm' })).toBeVisible();
  await page.getByRole('button', { name: 'Confirm and continue' }).click();
  await page.getByRole('button', { name: 'Lock my answers' }).click();
  await expect(page).toHaveURL(new RegExp(`${connection}$`));
}

const shot = async (p: Page, name: string) => {
  if (process.env.SCREENSHOTS) await p.screenshot({ path: `e2e/screenshots/m5-${name}.png`, fullPage: true });
};

test('invite, accept, both finish, both see the map', async ({ browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'one full two-person run is enough');
  test.setTimeout(900_000);
  const inviter = await (await browser.newContext()).newPage();
  const invitee = await (await browser.newContext()).newPage();

  await signIn(inviter, newEmail('inviter'));
  await fillProfile(inviter, ['5', '5', '1991'], 'Something long-term');
  await expect(inviter).toHaveURL(/\/welcome\/next$/); // saved; /home would otherwise bounce back to the profile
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
  await expect(invitee).toHaveURL(/\/sign-in$/);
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
  await shot(invitee, 'your-part');

  await completeAssessment(inviter);
  await inviter.goto(connection);
  await answerConnectionQuestions(inviter);

  // The invitee confirms first and sees a friendly waiting state; the analysis runs once both have confirmed.
  await reviewAndConfirm(invitee, connection);
  await expect(invitee.getByRole('heading', { name: /Waiting for Alex/ })).toBeVisible();
  await expect(invitee.getByRole('navigation', { name: 'Where this connection is' })).toBeVisible();
  await reviewAndConfirm(inviter, connection);

  for (const p of [inviter, invitee]) {
    await p.goto(connection);
    await expect(p.getByRole('heading', { name: 'Your results are ready' })).toBeVisible({ timeout: 20_000 });
    await expect(p.getByRole('heading', { name: 'Compatibility Index' })).toBeVisible();
    // Visible text only (innerText skips the <style> inside the theme art): never a percentage.
    expect(await p.locator('main').innerText()).not.toMatch(/\d\s?%/);
  }
  await expectNoAxeViolations(inviter, 'map');
  await shot(inviter, 'map');
  await inviter.goto('/home');
  // The card names the connection (CS-number), says where it stands and offers one clear button.
  await expect(inviter.getByText('Your results are ready · Unlock')).toBeVisible();
  await expect(inviter.getByText(/CS-\d{4,}/).first()).toBeVisible();
  await expect(inviter.getByText('See results')).toBeVisible();

  // Unlock, the report and its PDFs are covered by bills.spec.ts and couple-report.spec.ts.

  // Milestone 7: deleting an account ends the connection for both; the other person sees only that.
  await invitee.goto('/settings');
  await invitee.getByRole('button', { name: 'Delete account' }).click();
  await invitee.getByLabel('Type DELETE to confirm').fill('DELETE');
  await invitee.getByRole('button', { name: 'Delete my account' }).click();
  await expect(invitee).toHaveURL(/\/$/);
  await inviter.goto('/home');
  await expect(inviter.getByText('A connection is no longer available.').first()).toBeVisible();
  await inviter.goto(connection);
  await expect(inviter.getByRole('heading', { name: /This page isn.t here/ })).toBeVisible();
});
