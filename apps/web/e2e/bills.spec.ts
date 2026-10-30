// The session bill with two real browser contexts (docs/plans/couple-report-v2.md, Phase 4): Split it and
// I'll cover it end to end through the practice checkout, a failed payment, a late webhook, the same webhook twice,
// walking away, nudge limits, a partner who never pays (the daily job at day 7 and day 30), a stranger getting 404,
// and the two PDF downloads. Needs the local database, PAYMENTS_MODE=mock on the server
// (the Playwright config sets it). Each scenario starts from fresh demo people (pnpm db:demo).
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { expectNoAxeViolations } from './helpers';

test.skip(!process.env.DATABASE_URL && !process.env.CI, 'needs the local database (pnpm db:up)');
test.describe.configure({ mode: 'serial' });

const ROOT = path.join(process.cwd(), '..', '..');
const PASSWORD = 'ErosIQ-demo-2026';
const reseed = () => execFileSync('pnpm', ['db:demo'], { cwd: ROOT, stdio: 'ignore', shell: true });
const jobs = (nowIso: string) => execFileSync('pnpm', ['jobs:daily', '--now', nowIso], { cwd: ROOT, stdio: 'ignore', shell: true });

async function signIn(page: Page, email: string) {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/sign-in/);
}

async function person(browser: Browser, email: string) {
  const page = await (await browser.newContext()).newPage();
  await signIn(page, email);
  return page;
}

/** Opens the connection with the other demo person from Home and returns its path, such as /c/<uuid>. */
async function openConnection(page: Page, name: string) {
  await page.goto('/home');
  await page.getByRole('link', { name: new RegExp(name) }).first().click();
  await expect(page).toHaveURL(/\/c\/[0-9a-f-]{36}$/);
  return new URL(page.url()).pathname;
}

async function toChoice(page: Page, conn: string) {
  await page.goto(conn);
  await page.getByRole('link', { name: 'Unlock our report' }).click();
  await expect(page.getByRole('heading', { name: 'How would you like to pay?' })).toBeVisible();
}

/** From the choice screen, picks an option and pays on the practice checkout with the given test switch. */
async function pay(page: Page, option: 'Split it' | 'I’ll cover it', how: 'Pay (test)' | 'Payment fails' | 'Webhook arrives late' | 'Webhook sent twice' | 'Walk away' = 'Pay (test)') {
  await page.getByRole('radio', { name: new RegExp(`^${option}`) }).click();
  await page.getByRole('button', { name: /^Pay ₹/ }).click();
  await expect(page).toHaveURL(/\/checkout\?order=order_mock_/);
  if (how !== 'Pay (test)') await page.getByText('Test switches').click();
  await page.getByRole('button', { name: how, exact: true }).click();
}

test.describe('the session bill', () => {
  test.setTimeout(300_000);
  test.beforeEach(({ baseURL: _baseURL }, info) => {
    test.skip(info.project.name !== 'desktop', 'the two-person flows run once, on desktop');
    reseed();
  });

  test('split it: the first half waits, the second opens it for both', async ({ browser }) => {
    const alex = await person(browser, 'alex@demo.erosiq.local');
    const jamie = await person(browser, 'jamie@demo.erosiq.local');
    const conn = await openConnection(alex, 'Jamie');

    // The map shows the bill card.
    await alex.goto(conn);
    await expect(alex.getByRole('heading', { name: 'Your couple report · ₹299 for both of you' })).toBeVisible();
    await expectNoAxeViolations(alex, 'map with bill card');
    await toChoice(alex, conn);
    await expect(alex.getByText('₹149.50 each. You pay now, Jamie pays their half.')).toBeVisible();
    await expect(alex.getByText('₹299. Opens for both of you right away.')).toBeVisible();
    await expectNoAxeViolations(alex, 'choose how to pay');

    await pay(alex, 'Split it');
    await expect(alex.getByRole('heading', { name: 'Waiting for Jamie' })).toBeVisible({ timeout: 60_000 });
    await expect(alex.getByText('Your half is in. The report opens when Jamie adds theirs.')).toBeVisible();
    await expect(alex.getByRole('button', { name: 'Pay the rest (₹149.50)' })).toBeVisible();
    await expectNoAxeViolations(alex, 'waiting for partner');

    // Jamie sees the banner on Home and the same message on the connection.
    await jamie.goto('/home');
    await expect(jamie.getByRole('region', { name: 'Your half needed' }).getByText('Alex paid their half of your couple report.')).toBeVisible();
    await expect(jamie.getByRole('link', { name: 'Alex paid their half of your couple report.' })).toBeVisible(); // and the same line in Updates
    await jamie.getByRole('link', { name: 'Pay my half', exact: true }).click();
    await expect(jamie.getByRole('heading', { name: 'Alex paid their half of your couple report.' })).toBeVisible();
    await expect(jamie.getByRole('button', { name: 'Pay my half · ₹149.50' })).toBeVisible();
    await expectNoAxeViolations(jamie, 'your half needed');
    await jamie.getByRole('button', { name: 'Pay my half · ₹149.50' }).click();
    await expect(jamie).toHaveURL(/\/checkout\?order=order_mock_/);
    await jamie.getByRole('button', { name: 'Pay (test)', exact: true }).click();
    await expect(jamie.getByRole('link', { name: 'Read our report' }).first()).toBeVisible({ timeout: 90_000 });

    // Alex's page catches up on its own, and both read the same report.
    await alex.goto(`${conn}/unlock`);
    await expect(alex.getByRole('link', { name: 'Read our report' }).first()).toBeVisible({ timeout: 60_000 });
    for (const p of [alex, jamie]) {
      await p.goto(`${conn}/report`);
      await expect(p.getByRole('tab', { name: 'Together' })).toBeVisible();
      await expect(p.getByRole('tab', { name: 'Just for you' })).toBeVisible();
      await expect(p.getByRole('link', { name: 'Download our report (PDF)' })).toBeVisible();
    }
  });

  test('I’ll cover it: one payment opens the report for both', async ({ browser }) => {
    const alex = await person(browser, 'alex@demo.erosiq.local');
    const jamie = await person(browser, 'jamie@demo.erosiq.local');
    const conn = await openConnection(alex, 'Jamie');
    await toChoice(alex, conn);
    await pay(alex, 'I’ll cover it');
    await expect(alex.getByRole('link', { name: 'Read our report' }).first()).toBeVisible({ timeout: 90_000 });
    await jamie.goto(conn);
    await expect(jamie.getByRole('link', { name: 'Read our report' }).first()).toBeVisible();
    await jamie.goto(`${conn}/report`);
    await expect(jamie.getByRole('tab', { name: 'Together' })).toBeVisible();
  });

  test('a payment that fails changes nothing and can be tried again', async ({ browser }) => {
    const alex = await person(browser, 'alex@demo.erosiq.local');
    const conn = await openConnection(alex, 'Jamie');
    await toChoice(alex, conn);
    await pay(alex, 'I’ll cover it', 'Payment fails');
    await expect(alex).toHaveURL(/\/unlock\?failed=1/);
    await expect(alex.getByText('That didn’t go through.')).toBeVisible();
    await expect(alex.getByText('Nothing changed on your bill.')).toBeVisible();
    await expect(alex.getByText('If any money left your account, it is refunded automatically.')).toBeVisible();
    await expectNoAxeViolations(alex, 'payment failed');
    await expect(alex.getByRole('radio', { name: /^I’ll cover it/ })).toBeVisible(); // still unpaid: both options again
  });

  test('a late webhook shows "Confirming" and then catches up', async ({ browser }) => {
    const alex = await person(browser, 'alex@demo.erosiq.local');
    const conn = await openConnection(alex, 'Jamie');
    await toChoice(alex, conn);
    await pay(alex, 'I’ll cover it', 'Webhook arrives late');
    await expect(alex.getByRole('heading', { name: 'Confirming your payment…' })).toBeVisible();
    await expectNoAxeViolations(alex, 'confirming');
    await expect(alex.getByRole('link', { name: 'Read our report' }).first()).toBeVisible({ timeout: 90_000 });
  });

  test('the same webhook twice, and walking away, change nothing wrong', async ({ browser }) => {
    const alex = await person(browser, 'alex@demo.erosiq.local');
    const conn = await openConnection(alex, 'Jamie');
    await toChoice(alex, conn);
    await pay(alex, 'Split it', 'Walk away');
    await expect(alex.getByRole('heading', { name: 'How would you like to pay?' })).toBeVisible(); // nothing paid
    await pay(alex, 'Split it', 'Webhook sent twice');
    await expect(alex.getByRole('heading', { name: 'Waiting for Jamie' })).toBeVisible({ timeout: 60_000 });
    // One half is in, not two.
    await expect(alex.getByRole('button', { name: 'Pay the rest (₹149.50)' })).toBeVisible();
  });

  test('nudges: one every 24 hours, and the button says so', async ({ browser }) => {
    const alex = await person(browser, 'alex@demo.erosiq.local');
    const jamie = await person(browser, 'jamie@demo.erosiq.local');
    const conn = await openConnection(alex, 'Jamie');
    await toChoice(alex, conn);
    await pay(alex, 'Split it');
    await expect(alex.getByRole('heading', { name: 'Waiting for Jamie' })).toBeVisible({ timeout: 60_000 });
    await alex.getByRole('button', { name: 'Remind Jamie' }).click();
    await expect(alex.getByText('Nudge sent.')).toBeVisible();
    await expect(alex.getByRole('button', { name: 'Remind Jamie' })).toBeDisabled();
    await expect(alex.getByText(/You can send another one after/)).toBeVisible();
    await jamie.goto('/home');
    await expect(jamie.getByText(/would like to read your couple report with you/).first()).toBeVisible();
  });

  test('a partner who never pays: an offer at day 7, the half back at day 30', async ({ browser }) => {
    const alex = await person(browser, 'alex@demo.erosiq.local');
    const conn = await openConnection(alex, 'Jamie');
    await toChoice(alex, conn);
    await pay(alex, 'Split it');
    await expect(alex.getByRole('heading', { name: 'Waiting for Jamie' })).toBeVisible({ timeout: 60_000 });
    await expect(alex.getByRole('button', { name: 'Get my half back' })).toHaveCount(0);

    jobs(new Date(Date.now() + 8 * 86_400_000).toISOString());
    await alex.goto(`${conn}/unlock`);
    await expect(alex.getByRole('button', { name: 'Get my half back' })).toBeVisible();

    jobs(new Date(Date.now() + 31 * 86_400_000).toISOString());
    await alex.goto(`${conn}/unlock`);
    await expect(alex.getByRole('heading', { name: 'How would you like to pay?' })).toBeVisible(); // the bill started again
    await alex.goto('/home');
    await expect(alex.getByText('Your half was refunded.').first()).toBeVisible();
  });

  test('a stranger gets a 404 on the payment page, the report and both PDFs; the two PDFs download for the pair', async ({ browser }) => {
    const alex = await person(browser, 'alex@demo.erosiq.local');
    const jamie = await person(browser, 'jamie@demo.erosiq.local');
    const riley = await person(browser, 'riley@demo.erosiq.local');
    const conn = await openConnection(alex, 'Jamie');
    const id = conn.split('/').pop()!;

    // A stranger sees only the not-found screen (the status is 200 when the page streams behind its loading shell).
    await riley.goto(`${conn}/unlock`);
    await expect(riley.getByRole('heading', { name: /This page isn.t here/ })).toBeVisible();
    await expect(riley.getByRole('button', { name: /Pay|Unlock/ })).toHaveCount(0);
    expect((await riley.request.get(`/api/reports/${id}/pdf`)).status()).toBe(404);
    expect((await riley.request.get(`/api/reports/${id}/pdf/private`)).status()).toBe(404);
    // Not paid yet: a participant is asked to pay.
    expect((await alex.request.get(`/api/reports/${id}/pdf`)).status()).toBe(402);

    await toChoice(alex, conn);
    await pay(alex, 'I’ll cover it');
    await expect(alex.getByRole('link', { name: 'Read our report' }).first()).toBeVisible({ timeout: 90_000 });

    for (const [name, p] of [['alex', alex], ['jamie', jamie]] as const) {
      const together = await p.request.get(`/api/reports/${id}/pdf`);
      expect(together.status(), `${name} together`).toBe(200);
      expect(together.headers()['content-type']).toBe('application/pdf');
      expect((await together.body()).subarray(0, 5).toString()).toBe('%PDF-');
      const priv = await p.request.get(`/api/reports/${id}/pdf/private`);
      expect(priv.status(), `${name} private`).toBe(200);
      expect(priv.headers()['content-disposition']).toContain(`private-${id.slice(0, 8).toUpperCase()}`);
    }
    // The stranger still gets nothing, now that it is paid.
    expect((await riley.request.get(`/api/reports/${id}/pdf`)).status()).toBe(404);
    expect((await riley.request.get(`/api/reports/${id}/pdf/private`)).status()).toBe(404);
    await riley.goto(`${conn}/report`);
    await expect(riley.getByRole('heading', { name: /This page isn.t here/ })).toBeVisible();
  });
});
