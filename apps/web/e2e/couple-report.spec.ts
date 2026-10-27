// Couple report on the ten fixtures (dev preview route /design/report/:n): accessibility (axe, serious and
// critical), no console errors or hydration warnings, no horizontal page scroll, tabs and chapter navigation,
// in Sweetheart and Moonlit. Run against the built app (default) or any running server with E2E_BASE_URL.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { THEME_IDS_E2E, themeState } from './helpers';

const FIXTURES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

async function open(page: Page, id: number) {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`/design/report/${id}`, { waitUntil: 'networkidle' });
  await expect(page.getByRole('tab', { name: 'Together' })).toHaveAttribute('aria-selected', 'true');
  await page.waitForTimeout(800); // hydrated
  return errors;
}

async function serious(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  return r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`);
}

for (const scheme of THEME_IDS_E2E) {
  test.describe(scheme, () => {
    test.use({ storageState: themeState(scheme) });
    for (const id of FIXTURES) {
      test(`fixture ${id}: no serious accessibility issues, no console errors, no sideways scroll`, async ({ page }) => {
        const errors = await open(page, id);
        await page.locator('details').evaluateAll((els) => els.forEach((e) => ((e as HTMLDetailsElement).open = true)));
        expect(await serious(page), 'together').toEqual([]);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, 'horizontal page scroll').toBeLessThanOrEqual(0);

        await page.getByRole('tab', { name: 'Just for you' }).click();
        await page.locator('#panel-private details').evaluateAll((els) => els.forEach((e) => ((e as HTMLDetailsElement).open = true)));
        expect(await serious(page), 'private').toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 'private scroll').toBeLessThanOrEqual(0);
        expect(errors).toEqual([]);
      });
    }
  });
}

test('tabs, chapter links and the remembered chapter work, and nothing breaks without storage', async ({ page, context }) => {
  await context.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get: () => { throw new Error('blocked'); } });
  });
  const errors = await open(page, 1);
  await page.goto('/design/report/1#chapter-3', { waitUntil: 'networkidle' });
  await expect(page.locator('#chapter-3-title')).toBeVisible();
  await page.getByRole('tab', { name: 'Just for you' }).click();
  await expect(page.getByRole('heading', { name: 'Your priorities' })).toBeVisible();
  await expect(page.getByText('Only you can see this', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Together' }).click();
  expect(errors.filter((e) => !/blocked/.test(e))).toEqual([]);
});

// The payment screens (dev previews with made-up bills): accessibility, no console errors, no sideways scroll.
const PAY = ['choose', 'waiting', 'waiting-cooldown', 'half-needed', 'confirming', 'failed', 'building', 'gift', 'ready', 'card-choose', 'card-waiting', 'card-half-needed', 'card-paid'];
for (const scheme of THEME_IDS_E2E) {
  test.describe(`payment screens, ${scheme}`, () => {
    test.use({ storageState: themeState(scheme) });
    for (const state of PAY) {
      test(`${state}: no serious accessibility issues, no console errors, no sideways scroll`, async ({ page }) => {
        const errors: string[] = [];
        page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
        page.on('pageerror', (e) => errors.push(String(e)));
        // The footer links to /privacy, /method and /terms, which do not exist yet (before this work); their prefetches 404.
        page.on('response', (r) => r.status() >= 400 && !/\/(privacy|method|terms)\b/.test(r.url()) && errors.push(`${r.status()} ${r.url()}`));
        await page.goto(`/design/pay/${state}`, { waitUntil: 'load' });
        await page.waitForTimeout(800);
        expect(await serious(page)).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
        expect(errors).toEqual([]);
      });
    }
  });
}
