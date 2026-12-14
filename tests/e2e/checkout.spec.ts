import { expect, test } from '@playwright/test';
import { addItem, mockAdmin, signIn } from './helpers';

test.describe('checkout and tracking', () => {
  test.beforeEach(async ({ page, request }) => {
    await mockAdmin(request, 'reset');
    await page.goto('/');
    await signIn(page);
  });

  test('@smoke Geta delivery: every figure from the quote, no service fee, live tracking with a map and a code', async ({ page }) => {
    await addItem(page, '/restaurant/cafe-shaze', /^Lamprais\b/);
    await page.goto('/checkout');
    await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible();
    await expect(page.getByTestId('q-service')).toHaveText('None');
    await expect(page.getByTestId('q-total')).toHaveText(/^Rs [\d,]+/);
    await expect(page.getByText(/tip/i)).toHaveCount(0);
    const total = await page.getByTestId('q-total').textContent();
    await expect(page.getByRole('radio', { name: /Visa ending 4242/ })).toBeChecked();
    await page.getByTestId('place-order').click();
    await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/);
    await expect(page.getByTestId('order-status')).toBeVisible();
    await expect(page.getByText(total!.trim()).first()).toBeVisible();
    await expect(page.getByTestId('handover-code')).toHaveText(/^\d{4}$/);
    await expect(page.getByTestId('order-map')).toBeVisible();
    await expect(page.getByTestId('inhouse-delivery')).toHaveCount(0);
    // Basket was cleared.
    await expect(page.getByRole('button', { name: /Basket, empty/ })).toBeVisible();
  });

  test('in-house delivery never shows a map, and offers a call to the store', async ({ page }) => {
    await addItem(page, '/market/mkb-supermart', /^Ambul Bananas/, 4);
    await page.goto('/checkout');
    await expect(page.getByTestId('q-total')).toBeVisible();
    await page.getByTestId('place-order').click();
    await expect(page).toHaveURL(/\/orders\//);
    await expect(page.getByTestId('inhouse-delivery')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Call MKB Supermart' })).toHaveAttribute('href', /^tel:\+94/);
    await expect(page.getByTestId('order-map')).toHaveCount(0);
  });

  test('a basket under the minimum shows the shortfall from the API and cannot be placed', async ({ page }) => {
    await addItem(page, '/market/mkb-supermart', /^Ambul Bananas/);
    await page.goto('/checkout');
    await expect(page.getByTestId('shortfall')).toContainText('Rs 1,500');
    await expect(page.getByTestId('place-order')).toBeDisabled();
    // Collecting has no minimum.
    await page.getByRole('radio', { name: /collect it/ }).click();
    await expect(page.getByTestId('shortfall')).toHaveCount(0);
    await expect(page.getByTestId('place-order')).toBeEnabled();
  });

  test('a double click places exactly one order', async ({ page }) => {
    await addItem(page, '/restaurant/cafe-shaze', /^Lamprais\b/);
    await page.goto('/checkout');
    const btn = page.getByTestId('place-order');
    await expect(btn).toBeEnabled();
    const posts: string[] = [];
    page.on('request', (r) => r.method() === 'POST' && r.url().endsWith('/api/proxy/customer/orders') && posts.push(r.headers()['idempotency-key'] ?? ''));
    await btn.dblclick();
    await expect(page).toHaveURL(/\/orders\//);
    expect(new Set(posts).size).toBe(1);
    await page.goto('/orders');
    await expect(page.getByTestId('active-order').filter({ hasText: 'Cafe Shaze' })).toHaveCount(1);
  });

  test('when prices change, checkout asks to confirm the new total', async ({ page, request }) => {
    await addItem(page, '/restaurant/cafe-shaze', /^Lamprais\b/);
    await page.goto('/checkout');
    await expect(page.getByTestId('place-order')).toBeEnabled();
    const shaze = await (await request.get('http://localhost:8380/api/v1/outlets/cafe-shaze')).json();
    await mockAdmin(request, `outlets/${shaze.id}/bump-prices`);
    await page.getByTestId('place-order').click();
    await expect(page.getByTestId('reconfirm')).toContainText('Prices changed');
    await expect(page.getByTestId('place-order')).toBeEnabled();
    await page.getByTestId('place-order').click();
    await expect(page).toHaveURL(/\/orders\//);
  });

  test('a new card goes through the provider page and comes back', async ({ page }) => {
    await addItem(page, '/restaurant/cafe-shaze', /^Lamprais\b/);
    await page.goto('/checkout');
    await page.getByRole('radio', { name: /Pay with another card/ }).check();
    await page.getByTestId('place-order').click();
    await expect(page).toHaveURL(/__mock\/pay\//);
    await page.getByLabel(/card number/i).fill('4242424242424242');
    await page.getByRole('button', { name: /pay/i }).first().click();
    await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/);
    await expect(page.getByText('Order sent to Cafe Shaze.')).toBeVisible();
  });

  test('cancel is offered only before the store accepts', async ({ page, request }) => {
    await mockAdmin(request, 'auto', { on: false });
    try {
      await addItem(page, '/restaurant/cafe-shaze', /^Lamprais\b/);
      await page.goto('/checkout');
      await page.getByTestId('place-order').click();
      await expect(page).toHaveURL(/\/orders\//);
      await page.getByTestId('cancel-order').click();
      await page.getByTestId('confirm-cancel').click();
      await expect(page.getByTestId('order-status')).toHaveText(/Cancelled/);
      await expect(page.getByTestId('cancel-order')).toHaveCount(0);
    } finally {
      await mockAdmin(request, 'auto', { on: true });
    }
  });
});
