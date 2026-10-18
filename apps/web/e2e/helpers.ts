// Shared end-to-end helpers: sign in through the local mail sink and set up a profile.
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

export async function signIn(page: Page, email: string) {
  await page.goto('/auth');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(page.getByRole('heading', { name: 'Enter the code' })).toBeVisible();
  await typeCode(page, await readCode(email));
  await page.getByRole('button', { name: 'Verify and continue' }).click();
}

export async function fillProfile(page: Page, dob: [string, string, string], intention = 'Not sure yet') {
  await expect(page.getByRole('heading', { name: 'Tell us a little about you' })).toBeVisible();
  await page.getByLabel('First name').fill('Alex');
  await page.getByLabel('Day').fill(dob[0]);
  await page.getByLabel('Month').fill(dob[1]);
  await page.getByLabel('Year').fill(dob[2]);
  await page.getByLabel('Gender').selectOption({ label: 'Non-binary' });
  await page.getByLabel('What are you hoping for?').selectOption({ label: intention });
  await page.getByRole('radio', { name: 'Colour 3' }).click();
  await page.getByRole('button', { name: 'Save and continue' }).click();
}

/** Fails on any WCAG 2.2 AA violation on the current page. */
export async function expectNoAxeViolations(page: Page, where: string) {
  await page.waitForTimeout(600);
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(r.violations.map((v) => `${where} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 2).join(' | ')}`)).toEqual([]);
}
