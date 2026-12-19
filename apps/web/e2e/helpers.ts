// Shared end-to-end helpers: sign in through the local mail sink and set up a profile.
import { execFileSync } from 'node:child_process';
import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export const MAIL_DIR = path.join(process.cwd(), '.scratch', 'mail');
export const newEmail = (tag: string) => `e2e-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@test.erosiq.local`;

export async function readCode(email: string): Promise<string> {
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

export async function typeCode(page: Page, code: string) {
  await page.getByLabel('Digit 1').fill(code[0]!);
  for (let i = 1; i < 6; i++) await page.getByLabel(`Digit ${i + 1}`).fill(code[i]!);
}

const emailOf = new WeakMap<Page, string>();

/** Local database as the owner (docker exec), for end-to-end set-up only. */
export const psql = (sql: string) => execFileSync('docker', ['exec', 'erosiq-app-postgres-1', 'psql', '-U', 'erosiq_owner', '-d', 'erosiq', '-tA', '-c', sql], { encoding: 'utf8' });

/**
 * ErosShield is the gate in front of the assessment. Journeys that are about something else mark their new person as Passed
 * (method e2e_seed), exactly as the dev seed does. The ErosShield flow itself is covered by shield.spec.ts.
 */
export function markShieldPassed(email: string) {
  const e = email.replace(/'/g, "''");
  psql(`insert into shield_profiles (user_id, level, phone_verified_at, email_verified_at, liveness_passed_at, liveness_method, passed_at)
    select id, 'PASSED', now(), now(), now(), 'e2e_seed', now() from "user" where email = '${e}'
    on conflict (user_id) do update set level = 'PASSED', phone_verified_at = now(), email_verified_at = now(), liveness_passed_at = now(), liveness_method = 'e2e_seed', passed_at = now()`);
}

export async function signIn(page: Page, email: string) {
  emailOf.set(page, email);
  // Accounts use email + password now (D-090); a new address signs up, which also signs in.
  await page.goto('/sign-up');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('Erosiq-test-Pass9!');
  await page.getByRole('button', { name: 'Create account' }).click();
}

export async function fillProfile(page: Page, dob: [string, string, string], intention = 'Not sure yet', opts: { shield?: boolean } = {}) {
  await expect(page.getByRole('heading', { name: 'Tell us a little about you' })).toBeVisible();
  await page.getByLabel('First name').fill('Alex');
  await page.getByLabel('Day').fill(dob[0]);
  await page.getByLabel('Month').fill(dob[1]);
  await page.getByLabel('Year').fill(dob[2]);
  await page.getByLabel('Gender').selectOption({ label: 'Non-binary' });
  await page.getByLabel('What are you hoping for?').selectOption({ label: intention });
  await page.getByRole('radio', { name: 'Colour 3' }).click();
  await page.getByRole('button', { name: 'Save and continue' }).click();
  // A person whose profile was accepted is marked as having passed ErosShield (under-18 attempts never get this far).
  const email = emailOf.get(page);
  if (email && opts.shield !== false && (await page.waitForURL(/\/welcome\/next|\/home|\/i\//, { timeout: 15_000 }).then(() => true, () => false))) markShieldPassed(email);
}

/** Fails on any WCAG 2.2 AA violation on the current page. */
export async function expectNoAxeViolations(page: Page, where: string) {
  await page.waitForTimeout(600);
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(r.violations.map((v) => `${where} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 2).join(' | ')}`)).toEqual([]);
}

/** Answers every radio group on the screen with its third option (or last), or ticks the first checkbox. */
export async function answerScreen(page: Page) {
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

/** Answers one part's questions until its Section complete (or Needs) page. */
export async function answerPart(page: Page, slug: string, onFirst?: () => Promise<void>) {
  for (let i = 1; i < 80; i++) {
    await expect(page).toHaveURL(new RegExp(`/assessment/${slug}/(\\d+|done|boundaries)$`));
    if (/\/(done|boundaries)$/.test(page.url())) return;
    if (i === 1 && onFirst) await onFirst();
    await answerScreen(page);
    const before = page.url();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await page.waitForURL((u) => u.toString() !== before);
  }
  throw new Error(`${slug}: too many questions`);
}

export const PARTS = ['intellectual', 'psychological', 'intimacy', 'values', 'conflict', 'spiritual', 'needs'] as const;

/** Waits until every queued answer has been saved (a full page load drops anything unsaved). */
export async function waitSaved(page: Page) {
  await expect(page.getByRole('status').filter({ hasText: /^Saved$/ })).toBeVisible();
}

/** Completes and submits the whole assessment from wherever the person is. */
export async function completeAssessment(page: Page) {
  await page.goto('/assessment');
  await page.getByRole('button', { name: /^(Begin|Continue where you left off)$/ }).click();
  await expect(page).toHaveURL(/\/assessment\/\w+$/);
  for (const slug of PARTS) {
    if (!page.url().endsWith('/assessment')) await waitSaved(page);
    await page.goto(`/assessment/${slug}`);
    if (slug === 'intimacy') await page.getByRole('link', { name: 'I’m ready' }).click();
    else await page.getByRole('link', { name: /^(Start|Continue) section$/ }).click();
    await answerPart(page, slug);
  }
  const qualities = page.locator('section[aria-labelledby="qualities"] [role="radiogroup"]');
  for (let i = 0; i < (await qualities.count()); i++) await qualities.nth(i).getByRole('radio').nth(2).click();
  await page.getByRole('link', { name: 'Save and continue' }).click();
  await expect(page).toHaveURL(/\/assessment\/priorities$/);
  // Priorities is its own section: an intro, short pages of two areas each, then one last check.
  await page.getByRole('link', { name: 'Start', exact: true }).click();
  // As many area pages as the item has (two rows each), until the check page.
  for (let guard = 0; guard < 8 && !page.url().endsWith('/check'); guard++) {
    const before = page.url();
    const ratings = page.getByRole('region', { name: 'How much should each area count in your results?' }).getByRole('radiogroup');
    await ratings.first().waitFor();
    // The page re-renders as answers autosave: keep answering any row still open until Next is available.
    await expect(async () => {
      const rows = await ratings.count();
      for (let i = 0; i < rows; i++) {
        const important = ratings.nth(i).getByRole('radio', { name: 'Important', exact: true });
        if ((await important.getAttribute('aria-checked')) !== 'true') await important.click({ timeout: 5000 });
      }
      await page.getByRole('link', { name: 'Next', exact: true }).click({ timeout: 4000, force: true });
      await expect(page).not.toHaveURL(before, { timeout: 4000 });
    }).toPass({ timeout: 45_000 });
  }
  await expect(page).toHaveURL(/\/assessment\/priorities\/check$/);
  await page.getByRole('radio', { name: 'Still accurate' }).click();
  await page.getByRole('button', { name: 'Finish assessment' }).click();
  await expect(page).toHaveURL(/\/assessment\/complete$/);
}

/** The saved-theme cookie of a returning visitor, so the first-visit "Choose your vibe" gate is skipped. */
export const THEME_IDS_E2E = ['sweetheart', 'moonlit'] as const;
export type E2eTheme = (typeof THEME_IDS_E2E)[number];
export function themeState(theme: E2eTheme) {
  const host = new URL(process.env.E2E_BASE_URL ?? 'http://localhost:3100').hostname;
  return { cookies: [{ name: 'erosiq-theme', value: theme, domain: host, path: '/', expires: -1, httpOnly: false, secure: false, sameSite: 'Lax' as const }], origins: [] };
}
