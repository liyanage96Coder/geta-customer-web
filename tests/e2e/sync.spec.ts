import { expect, test } from '@playwright/test';
import { addItem, liveReady, mockAdmin, signIn } from './helpers';

test.describe('web ↔ web ↔ phone sync', () => {
  test.beforeEach(async ({ request }) => {
    await mockAdmin(request, 'reset');
  });

  test('an order placed in one browser shows up live in another', async ({ browser }) => {
    const a = await browser.newContext({ timezoneId: 'Asia/Colombo' });
    const b = await browser.newContext({ timezoneId: 'Asia/Colombo' });
    const pa = await a.newPage();
    const pb = await b.newPage();
    await pa.goto('/');
    await signIn(pa);
    await pb.goto('/');
    await signIn(pb);
    await pb.goto('/orders');
    await expect(pb.getByTestId('active-order')).toHaveCount(1); // the seeded Burger Lab order
    await liveReady(pb);
    await addItem(pa, '/restaurant/cafe-shaze', /^Lamprais\b/);
    await pa.goto('/checkout');
    await pa.getByTestId('place-order').click();
    await expect(pa).toHaveURL(/\/orders\//);
    // No reload in B: the per-customer queue brings it in.
    await expect(pb.getByTestId('active-order').filter({ hasText: 'Cafe Shaze' })).toBeVisible({ timeout: 15_000 });
    await a.close();
    await b.close();
  });

  test('an order placed on the phone appears on the web, tagged', async ({ page, request }) => {
    await page.goto('/');
    await signIn(page);
    await page.goto('/orders');
    await expect(page.getByTestId('active-order')).toHaveCount(1);
    await liveReady(page);
    await mockAdmin(request, 'mobile-order');
    await expect(page.getByText('New order placed on your phone.')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('active-order').filter({ hasText: 'Placed on the Geta app' })).toBeVisible();
  });

  test('order status moves live without a reload', async ({ page, request }) => {
    await mockAdmin(request, 'auto', { on: false });
    try {
      await page.goto('/');
      await signIn(page);
      await addItem(page, '/restaurant/cafe-shaze', /^Lamprais\b/);
      await page.goto('/checkout');
      await page.getByTestId('place-order').click();
      await expect(page).toHaveURL(/\/orders\/([0-9a-f-]+)$/);
      const id = page.url().split('/').pop()!;
      await expect(page.getByTestId('order-status')).toHaveText(/Sent to the store/);
      await mockAdmin(request, `orders/${id}/advance`);
      await expect(page.getByTestId('order-status')).toHaveText(/In the kitchen/, { timeout: 10_000 });
      await expect(page.getByTestId('cancel-order')).toHaveCount(0);
    } finally {
      await mockAdmin(request, 'auto', { on: true });
    }
  });
});
