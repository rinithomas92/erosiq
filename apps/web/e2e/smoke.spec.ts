import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { THEME_IDS_E2E, themeState } from './helpers';

// Landing + /design: render, no horizontal scroll at phone width, no colour-only or contrast failures,
// and the brand rules that are checkable in the DOM.
const PAGES = ['/', '/design'] as const;

for (const scheme of THEME_IDS_E2E) {
  test.describe(`${scheme} theme`, () => {
    test.use({ storageState: themeState(scheme) });

    for (const path of PAGES) {
      test(`${path} renders with no axe violations`, async ({ page }) => {
        await page.goto(path);
        await settle(page);
        const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
        expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
      });

      test(`${path} has no horizontal scroll at 360px`, async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 780 });
        await page.goto(path);
        await settle(page);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow).toBeLessThanOrEqual(0);
      });

      if (process.env.SCREENSHOTS) {
        test(`${path} screenshot`, async ({ page }, info) => {
          await page.goto(path);
          await settle(page);
          const name = `${path === '/' ? 'landing' : path.slice(1)}-${info.project.name}-${scheme}.png`;
          await page.screenshot({ path: `e2e/screenshots/${name}`, fullPage: true });
        });
      }
    }
  });
}

test('landing shows bands, never a percentage, and the "doesn\'t predict" trust line', async ({ page }) => {
  await page.goto('/');
  const text = await page.locator('main').innerText();
  expect(text).not.toMatch(/\d\s?%/);
  expect(text).toContain('doesn’t predict whether a relationship will work');
  await expect(page.getByText('Moderate to Strong alignment')).toBeVisible();
});

test('header uses the horizontal logo at 40px and swaps files with the theme', async ({ page }) => {
  await page.context().addCookies(themeState('moonlit').cookies);
  await page.goto('/');
  const visible = page.locator('header img:visible').first();
  await expect(visible).toHaveAttribute('src', /erosiq-logo-horizontal-dark\.svg/);
  expect((await visible.boundingBox())?.height).toBeCloseTo(40, 0);
});

test('answer option shows all three selected cues', async ({ page }) => {
  await page.goto('/design');
  const selected = page.locator('[data-theme="sweetheart"] [role="radio"][data-state="checked"]').first();
  await expect(selected.locator('svg')).toBeVisible(); // check icon
  const style = await selected.evaluate((el) => {
    const s = getComputedStyle(el);
    return { bg: s.backgroundColor, border: s.borderTopWidth, borderColor: s.borderTopColor };
  });
  expect(style).toEqual({ bg: 'rgb(201, 130, 149)', border: '2px', borderColor: 'rgb(72, 40, 63)' });
});

test('number keys select answers on desktop', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard shortcut is a desktop affordance');
  await page.goto('/design');
  await page.keyboard.press('2');
  const radio = page.locator('[data-theme="sweetheart"] [role="radiogroup"]').first().locator('[role="radio"]').nth(1);
  await expect(radio).toHaveAttribute('data-state', 'checked');
});

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(900); // let entrance animations finish
}

test('end-anchored scale names its points "n of N" and shows the three selected cues (D-004)', async ({ page }) => {
  await page.goto('/design');
  const panel = page.locator('[data-theme="sweetheart"]');
  await expect(panel.getByRole('radio', { name: '1 of 5, Very gentle' })).toBeVisible();
  await expect(panel.getByRole('radio', { name: '3 of 5', exact: true })).toBeVisible();
  await expect(panel.getByRole('radio', { name: '5 of 5, Very direct' })).toBeVisible();
  const point = panel.getByRole('radio', { name: '4 of 5', exact: true });
  await point.click();
  await expect(point).toHaveAttribute('data-state', 'checked');
  const dot = point.locator('span').first();
  // Poll: the selected state eases in over 200ms.
  await expect
    .poll(() =>
      dot.evaluate((el) => {
        const s = getComputedStyle(el);
        return { bg: s.backgroundColor, border: s.borderTopWidth, borderColor: s.borderTopColor };
      }),
    )
    .toEqual({ bg: 'rgb(201, 130, 149)', border: '2px', borderColor: 'rgb(72, 40, 63)' });
  await expect(dot.locator('svg')).toBeVisible();
  await expect(panel.getByRole('radio', { name: 'No strong preference' })).toBeVisible();
});
