import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { addItem, mockAdmin, signIn } from './helpers';

/** WCAG 2.2 AA with axe on every route, light and dark. Serious and critical issues fail the build. */
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function audit(page: Page, label: string) {
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(400); // let sheet and drawer transitions finish, or colours read mid-fade
  const r = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const bad = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  const summary = bad.map(
    (v) =>
      `${v.id} (${v.impact}): ${v.nodes
        .map((n) => `${n.target.join(' ')} [${n.any[0]?.message ?? ''}]`)
        .slice(0, 4)
        .join(' | ')}`,
  );
  expect(summary, `${label}\n${summary.join('\n')}`).toEqual([]);
}

const PUBLIC = [
  '/',
  '/market/mkb-supermart',
  '/restaurant/cafe-shaze',
  '/restaurant/cafe-shaze?tab=reserve',
  '/restaurant/cafe-shaze?tab=info',
  '/offers',
  '/search?q=rice',
  '/legal/terms',
  '/legal/privacy',
  '/market/nope',
];
const PRIVATE = ['/checkout', '/orders', '/account'];

for (const theme of ['light', 'dark'] as const) {
  test.describe(`axe, ${theme}`, () => {
    test.beforeEach(async ({ page, request }) => {
      await mockAdmin(request, 'reset');
      await page.addInitScript((t) => localStorage.setItem('geta.theme', t), theme);
    });

    test(`public routes (${theme})`, async ({ page }) => {
      for (const path of PUBLIC) {
        await page.goto(path);
        await audit(page, `${theme} ${path}`);
      }
    });

    test(`signed-in routes and sheets (${theme})`, async ({ page }) => {
      await page.goto('/');
      await signIn(page);
      await addItem(page, '/restaurant/cafe-shaze', /^Lamprais\b/);
      for (const path of PRIVATE) {
        await page.goto(path);
        await audit(page, `${theme} ${path}`);
      }
      await page.goto('/orders');
      await page.getByTestId('active-order').first().getByRole('link').first().click();
      await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+/);
      await audit(page, `${theme} order page`);
      await page.goto('/restaurant/cafe-shaze');
      await page
        .getByRole('button', { name: /^Lamprais\b/ })
        .first()
        .click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await audit(page, `${theme} item sheet`);
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: /^Basket, / }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await audit(page, `${theme} basket drawer`);
    });

    test(`sign-in sheet (${theme})`, async ({ page }) => {
      await page.goto('/account');
      await page.getByRole('button', { name: 'Sign up or sign in' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await audit(page, `${theme} sign-in`);
    });
  });
}

test.describe('keyboard', () => {
  test.beforeEach(async ({ request }) => {
    await mockAdmin(request, 'reset');
  });

  test('item sheet and basket drawer: Escape closes, focus returns to the opener, stepper works', async ({ page }) => {
    await page.goto('/restaurant/cafe-shaze');
    const card = page.getByRole('button', { name: /^Lamprais\b/ }).first();
    await card.focus();
    await page.keyboard.press('Enter');
    const sheet = page.getByRole('dialog');
    await expect(sheet).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(card).toBeFocused();
    await card.press('Enter');
    await sheet.getByRole('button', { name: /Add to basket/ }).focus();
    await page.keyboard.press('Enter');
    await expect(sheet).toBeHidden();
    const basket = page.getByRole('button', { name: 'Basket, 1 item' });
    await basket.focus();
    await page.keyboard.press('Enter');
    const drawer = page.getByRole('dialog');
    await drawer.getByRole('button', { name: 'One more Lamprais' }).focus();
    await page.keyboard.press('Enter');
    await expect(drawer.getByRole('group', { name: 'Quantity of Lamprais' })).toContainText('2');
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await expect(page.getByRole('button', { name: 'Basket, 2 items' })).toBeFocused();
  });

  test('OTP sign-in by keyboard alone', async ({ page }) => {
    await page.goto('/account');
    await page.getByRole('button', { name: 'Sign up or sign in' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByLabel('Mobile number')).toBeFocused();
    await page.keyboard.type('771234567');
    await page.keyboard.press('Enter');
    await expect(page.getByLabel('Digit 1')).toBeFocused();
    await page.keyboard.type('123456'); // each digit moves to the next box; the last one submits
    await expect(page.getByText('Signed in. Welcome back.')).toBeVisible();
  });

  test('booking slots: arrow keys move between free times and skip full ones', async ({ page }) => {
    await page.goto('/restaurant/cafe-shaze?tab=reserve');
    const group = page.getByRole('radiogroup', { name: 'Time' });
    const first = group.getByRole('radio', { checked: true });
    await expect(first).toBeVisible();
    const before = await first.getAttribute('aria-label');
    await first.focus();
    await page.keyboard.press('ArrowRight');
    const now = group.getByRole('radio', { checked: true });
    await expect(now).not.toHaveAttribute('aria-label', before!);
    await expect(now).toBeFocused();
    await expect(now).toBeEnabled();
    await page.keyboard.press('End');
    await expect(group.getByRole('radio', { checked: true })).toBeFocused();
    await page.keyboard.press('Home');
    await expect(group.getByRole('radio', { checked: true })).toHaveAttribute('aria-label', before!);
  });
});
