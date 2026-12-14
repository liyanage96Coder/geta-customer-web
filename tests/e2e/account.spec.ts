import { expect, test } from '@playwright/test';
import { liveReady, mockAdmin, signIn } from './helpers';

test.describe('account', () => {
  test.beforeEach(async ({ page, request }) => {
    await mockAdmin(request, 'reset');
    await page.goto('/account');
    await signIn(page);
  });

  test('profile saves name and email', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Your account' })).toBeVisible();
    await page.getByLabel('Name').fill('Nimali Perera');
    await page.getByLabel(/Email/).fill('nimali@example.com');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Saved.')).toBeVisible();
    await page.reload();
    await expect(page.getByLabel('Name')).toHaveValue('Nimali Perera');
  });

  test('phone change needs a code sent to the new number, never shown on screen', async ({ page }) => {
    await page.getByRole('button', { name: 'Change', exact: true }).click();
    const sheet = page.getByRole('dialog');
    await sheet.getByLabel('New mobile number').fill('77 999 8888');
    await sheet.getByTestId('phone-send').click();
    await expect(sheet.getByText('123456')).toHaveCount(0);
    await sheet.getByLabel('6-digit code').fill('123456');
    await sheet.getByTestId('phone-verify').click();
    await expect(page.getByText('Mobile number updated.')).toBeVisible();
    await expect(page.getByLabel('Mobile number')).toHaveValue('+94 77 999 8888');
  });

  test('addresses can be removed', async ({ page }) => {
    const rows = page.getByTestId('address-row');
    await expect(rows.first()).toBeVisible();
    const before = await rows.count();
    expect(before).toBeGreaterThan(0);
    await page
      .getByTestId('address-row')
      .first()
      .getByRole('button', { name: /^Remove / })
      .click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /Remove/ })
      .click();
    await expect(page.getByText('Address removed.')).toBeVisible();
    await expect(rows).toHaveCount(before - 1);
  });

  test('a card is added on the provider page and comes back to the account', async ({ page }) => {
    await expect(page.getByTestId('card-row').first()).toBeVisible();
    const before = await page.getByTestId('card-row').count();
    await page.getByRole('button', { name: 'Add card' }).click();
    await expect(page).toHaveURL(/__mock\/pay\//);
    await page.getByLabel(/card number/i).fill('4242424242424242');
    await page.getByRole('button', { name: 'Save card' }).click();
    await expect(page).toHaveURL(/\/account/);
    await expect(page.getByTestId('card-row')).toHaveCount(before + 1);
  });

  test('sign out goes through the backend', async ({ page }) => {
    const logout = page.waitForRequest((r) => r.url().endsWith('/api/auth/logout') && r.method() === 'POST');
    await page.getByTestId('sign-out').click();
    await logout;
    await expect(page).toHaveURL(/\/$/);
    await page.goto('/account');
    await expect(page.getByRole('button', { name: 'Sign up or sign in' })).toBeVisible();
  });

  test('sign out everywhere signs the other browser out live', async ({ page, browser }) => {
    const other = await browser.newContext({ timezoneId: 'Asia/Colombo' });
    const po = await other.newPage();
    await po.goto('/account');
    await signIn(po);
    await expect(po.getByRole('heading', { name: 'Your account' })).toBeVisible();
    await liveReady(po);
    await page.reload();
    await expect(page.getByTestId('session-row').first()).toBeVisible();
    await page.getByTestId('sign-out-everywhere').click();
    await page.getByTestId('confirm-sign-out-everywhere').click();
    await expect(po.getByText('You were signed out on this device.')).toBeVisible({ timeout: 15_000 });
    await expect(po.getByRole('button', { name: 'Sign up or sign in' })).toBeVisible();
    await other.close();
  });
});
