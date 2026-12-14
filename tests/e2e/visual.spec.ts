import { expect, test, type Page } from '@playwright/test';
import { addItem, mockAdmin, signIn } from './helpers';

/**
 * Screenshots of the main screens, light and dark, at 390px and 1280px. Baselines live next to
 * this file; refresh them with `pnpm test:e2e --grep @visual --update-snapshots` after a deliberate
 * design change. Live, time-based and image-heavy regions are masked so only layout is compared.
 */
const WIDTHS = [390, 1280] as const;
const THEMES = ['light', 'dark'] as const;

async function prepare(page: Page, theme: (typeof THEMES)[number], width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.addInitScript((t) => localStorage.setItem('geta.theme', t), theme);
}

const shoot = async (page: Page, name: string) => {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot(`${name}.png`, {
    fullPage: true,
    animations: 'disabled',
    caret: 'hide',
    stylePath: 'tests/e2e/visual.css',
    mask: [page.getByTestId('order-map'), page.locator('.greet, [data-visual="mask"]')],
  });
};

test.describe('@visual main screens', () => {
  test.beforeEach(async ({ request }) => {
    await mockAdmin(request, 'reset');
  });

  for (const theme of THEMES)
    for (const width of WIDTHS) {
      test(`home and a store, ${theme} ${width}`, async ({ page }) => {
        await prepare(page, theme, width);
        await page.goto('/');
        await shoot(page, `home-${theme}-${width}`);
        await page.goto('/restaurant/cafe-shaze');
        await shoot(page, `store-${theme}-${width}`);
      });

      test(`checkout, ${theme} ${width}`, async ({ page }) => {
        await prepare(page, theme, width);
        await page.goto('/');
        await signIn(page);
        await addItem(page, '/restaurant/cafe-shaze', /^Lamprais\b/);
        await page.goto('/checkout');
        await expect(page.getByTestId('q-total')).toBeVisible();
        await shoot(page, `checkout-${theme}-${width}`);
      });
    }
});
