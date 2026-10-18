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
  await shot(invitee, 'your-part');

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
  await shot(inviter, 'map');
  await inviter.goto('/home');
  await expect(inviter.getByText('Compatibility Map ready · reports locked')).toBeVisible();
  await expect(inviter.getByText(/Your Compatibility Map with Jamie|Your Compatibility Map with .+ is ready/).first()).toBeVisible();

  // Milestone 6: one unlock (beta-free locally, D-067) opens both reports; each reads only their own.
  await inviter.goto(`${connection}/unlock`);
  await expectNoAxeViolations(inviter, 'unlock');
  await inviter.getByRole('button', { name: /^(Unlock both reports|Pay \(test mode\))$/ }).click();
  await expect(inviter.getByRole('heading', { name: 'Reports unlocked for both of you' })).toBeVisible({ timeout: 30_000 });
  for (const p of [inviter, invitee]) {
    await p.goto(`${connection}/report`);
    await expect(p.getByRole('heading', { name: 'Your perspective on this connection' })).toBeVisible({ timeout: 20_000 });
    for (const h of ['Overall summary', 'Your perspective', 'Six dimensions', 'Where you align', 'Worth understanding', 'Your boundaries', 'The combined picture']) {
      await expect(p.getByRole('heading', { name: h, exact: true })).toBeVisible();
    }
    await expect(p.locator('article').getByText(/\d\s?%/)).toHaveCount(0);
    const pdf = await p.request.get(`/api/reports/${connection.split('/c/')[1]}/pdf`);
    expect(pdf.status()).toBe(200);
    expect(pdf.headers()['content-type']).toBe('application/pdf');
    expect((await pdf.body()).subarray(0, 4).toString()).toBe('%PDF');
    // The brand fonts are embedded, not a built-in fallback (D-068).
    const fonts = (await pdf.body()).toString('latin1').match(/\/BaseFont \/\w+\+[\w-]+/g) ?? [];
    expect(fonts.some((f) => f.includes('Newsreader'))).toBe(true);
    expect(fonts.some((f) => f.includes('PlusJakartaSans'))).toBe(true);
  }
  await expectNoAxeViolations(invitee, 'report');
  await shot(invitee, 'report');

  // Milestone 7: deleting an account ends the connection for both; the other person sees only that.
  await invitee.goto('/settings');
  await invitee.getByRole('button', { name: 'Delete account' }).click();
  await invitee.getByLabel('Type DELETE to confirm').fill('DELETE');
  await invitee.getByRole('button', { name: 'Delete my account' }).click();
  await expect(invitee).toHaveURL(/\/$/);
  await inviter.goto('/home');
  await expect(inviter.getByText('A connection is no longer available.')).toBeVisible();
  const gone = await inviter.goto(connection);
  expect(gone?.status()).toBe(404);
});
