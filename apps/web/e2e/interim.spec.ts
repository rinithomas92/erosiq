// Interim items in the browser: strict nonce CSP (D-076), invite email (D-071), Settings privacy controls
// (D-074, D-077), photo option hidden without R2 (D-075), Sentry off without a DSN (D-079), /admin access (D-073).
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { Pool } from 'pg';
import { fillProfile, MAIL_DIR, newEmail, signIn } from './helpers';

test.skip(!process.env.DATABASE_URL && !process.env.CI, 'needs the local database (pnpm db:up)');

/** A signed-in person with a finished profile. */
async function setUp(page: Page, dob: [string, string, string]) {
  await fillProfile(page, dob);
  await expect(page).toHaveURL(/\/welcome\/next$/);
}

/** Records CSP violations and any request to an outside host while the page is used. */
function watch(page: Page) {
  const violations: string[] = [];
  const outside: string[] = [];
  page.on('console', (m) => {
    if (/Content Security Policy|Content-Security-Policy/i.test(m.text())) violations.push(m.text());
  });
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol.startsWith('http') && u.hostname !== 'localhost') outside.push(u.host);
  });
  return { violations, outside };
}

test('pages carry a strict nonce CSP and nothing violates it', async ({ page }) => {
  const seen = watch(page);
  const res = await page.goto('/');
  const policy = res!.headers()['content-security-policy']!;
  expect(policy).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/);
  expect(policy).not.toContain("'unsafe-inline' 'strict-dynamic'");
  const nonce = /'nonce-([^']+)'/.exec(policy)![1]!;
  // Every script Next.js wrote into the page carries this request's nonce.
  const scripts = await page.locator('script').evaluateAll((els) => els.map((e) => (e as HTMLScriptElement).nonce));
  expect(scripts.length).toBeGreaterThan(0);
  expect(scripts.every((n) => n === nonce)).toBe(true);
  // A second request gets a different nonce.
  const again = (await page.request.get('/')).headers()['content-security-policy']!;
  expect(/'nonce-([^']+)'/.exec(again)![1]).not.toBe(nonce);

  await signIn(page, newEmail('csp'));
  await setUp(page, ['2', '2', '1992']);
  await page.goto('/home');
  await expect(page.getByRole('heading', { name: 'Hi Alex' })).toBeVisible();
  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  expect(seen.violations).toEqual([]);
  // Sentry is off without a DSN, and no page calls an outside host.
  expect(seen.outside).toEqual([]);
});

test('the invite dialog emails the link with the inviter’s first name only', async ({ page }) => {
  await signIn(page, newEmail('inviter-mail'));
  await setUp(page, ['3', '3', '1993']);
  await page.goto('/home');
  await page.getByRole('button', { name: 'Invite someone' }).first().click();
  const invitee = newEmail('invitee-mail');
  await page.getByLabel('Their email (optional)').fill(invitee);
  await page.getByRole('button', { name: 'Create my private link' }).click();
  const link = (await page.getByRole('dialog').locator('span.font-mono').textContent())!.trim();

  const file = path.join(MAIL_DIR, `${invitee}.invitation.json`);
  await expect.poll(() => readFile(file, 'utf8').then(() => true, () => false), { timeout: 10_000 }).toBe(true);
  const mail = JSON.parse(await readFile(file, 'utf8')) as { subject: string; text: string; html: string };
  expect(mail.subject).toBe('Alex invited you to ErosIQ');
  expect(mail.text).toContain(link);
  expect(mail.html).toContain(link);
  // React Email output: light, no images or tracking pixels.
  expect(mail.html).not.toMatch(/<img/i);
  expect(mail.text).not.toMatch(/1993|Non-binary/);
});

test('settings: toggles persist, data downloads, photo hidden without storage keys', async ({ page }) => {
  const email = newEmail('settings');
  await signIn(page, email);
  await setUp(page, ['4', '4', '1994']);
  await page.goto('/settings');

  await expect(page.getByText('Photo (optional)')).toHaveCount(0);
  const research = page.getByRole('checkbox', { name: 'Research use' });
  const reminders = page.getByRole('checkbox', { name: 'Reminder email' });
  await expect(research).not.toBeChecked(); // off by default (D-074)
  await expect(reminders).toBeChecked(); // on by default (D-077)
  await research.check();
  await reminders.uncheck();
  await page.waitForLoadState('networkidle');
  await expect(research).toBeEnabled();
  await expect(reminders).toBeEnabled();
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Research use' })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Reminder email' })).not.toBeChecked();

  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download' }).click();
  const file = await (await download).path();
  const data = JSON.parse(await readFile(file, 'utf8')) as Record<string, unknown>;
  expect(JSON.stringify(data)).toContain(email);
});

test('/admin is for admins only', async ({ page }) => {
  const email = newEmail('admin');
  await signIn(page, email);
  await setUp(page, ['5', '5', '1985']);
  expect((await page.goto('/admin'))!.status()).toBe(404);

  const auth = new Pool({ connectionString: process.env.DATABASE_URL_AUTH });
  try {
    await auth.query(`update "user" set role = 'admin' where email = $1`, [email]);
  } finally {
    await auth.end();
  }
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Admin' })).toBeVisible();
  await expect(page.getByText('Admin · admin')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Regenerate a report' })).toBeVisible();
});
