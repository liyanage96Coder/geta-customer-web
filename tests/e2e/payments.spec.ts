import { expect, test } from '@playwright/test';
import { addItem, liveReady, mockAdmin, signIn } from './helpers';

test.describe('payments and resilience', () => {
  test.beforeEach(async ({ page, request }) => {
    await mockAdmin(request, 'reset');
    await page.goto('/');
    await signIn(page);
  });

  const payWithNewCard = async (page: import('@playwright/test').Page, number: string) => {
    await page.goto('/checkout');
    await page.getByRole('radio', { name: /Pay with another card/ }).check();
    await page.getByTestId('place-order').click();
    await expect(page).toHaveURL(/__mock\/pay\//);
    await page.getByLabel(/card number/i).fill(number);
    await page.getByRole('button', { name: /^Pay$/ }).click();
  };

  test('a declined card keeps the basket, and a retry with another card goes through', async ({ page }) => {
    await addItem(page, '/restaurant/cafe-shaze', /^Lamprais\b/);
    await payWithNewCard(page, '4000000000000002');
    await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/);
    await expect(page.getByText(/payment didn.t go through/)).toBeVisible();
    await expect(page.getByRole('button', { name: /Basket, 1 item/ })).toBeVisible();
    await payWithNewCard(page, '4242424242424242');
    await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/);
    await expect(page.getByText('Order sent to Cafe Shaze.')).toBeVisible();
    await expect(page.getByRole('button', { name: /Basket, empty/ })).toBeVisible();
  });

  test('3-D Secure: the bank challenge returns to the order', async ({ page }) => {
    await addItem(page, '/restaurant/cafe-shaze', /^Lamprais\b/);
    await payWithNewCard(page, '4000000000003220');
    await expect(page.getByRole('heading', { name: /Confirm it.s you/ })).toBeVisible();
    await page.getByRole('button', { name: 'Approve' }).click();
    await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/);
    await expect(page.getByText('Order sent to Cafe Shaze.')).toBeVisible();
  });

  test('when the live connection drops, the strip says so, then recovers and refetches', async ({ page, request }) => {
    await page.goto('/orders');
    await expect(page.getByTestId('live-strip')).toBeVisible();
    await liveReady(page);
    await mockAdmin(request, 'sockets/drop', { ms: 5000 });
    await expect(page.getByText(/Reconnecting…/)).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('html[data-live="open"]')).toHaveCount(1, { timeout: 30_000 });
    await expect(page.getByText(/Reconnecting…/)).toHaveCount(0);
    // A change made while it was down still arrives (resync on reconnect, then live events).
    await page.waitForTimeout(300);
    await mockAdmin(request, 'mobile-order');
    await expect(page.getByText('New order placed on your phone.')).toBeVisible({ timeout: 15_000 });
  });
});
