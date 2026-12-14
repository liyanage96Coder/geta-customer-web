import { expect, test } from '@playwright/test';
import { mockAdmin, signIn } from './helpers';

test.describe('table bookings and ratings', () => {
  test.beforeEach(async ({ page, request }) => {
    await mockAdmin(request, 'reset');
    await page.goto('/');
    await signIn(page);
  });

  test('@smoke book a table: full slots disabled, pick a table, confirmation code, cancel', async ({ page }) => {
    await page.goto('/restaurant/cafe-shaze?tab=reserve');
    await page.getByRole('radio', { name: 'Tomorrow' }).click();
    await expect(page.getByRole('radio', { name: /7:00 pm, fully booked/ })).toBeDisabled();
    await expect(page.getByRole('radio', { name: /7:30 pm, fully booked/ })).toBeDisabled();
    await page.getByRole('radio', { name: /^6:00 pm$/ }).click();
    await page.locator('label.opt').filter({ hasText: 'seats' }).first().click();
    await page.getByTestId('reserve').click();
    const sheet = page.getByRole('dialog');
    await expect(sheet.getByTestId('booking-code')).toHaveText(/^GT-/);
    await sheet.getByRole('button', { name: 'Done' }).click();
    const row = page.getByTestId('my-booking').filter({ hasText: '6:00 pm' });
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: /Cancel booking/ }).click();
    await expect(page.getByText('Booking cancelled.')).toBeVisible();
    await expect(row).toHaveCount(0);
  });

  test('a big party pays a non-refundable advance first', async ({ page }) => {
    await page.goto('/restaurant/cafe-shaze?tab=reserve');
    await page.getByRole('radio', { name: '8', exact: true }).click();
    await page.getByRole('radio', { name: 'Tomorrow' }).click();
    const adv = page.getByTestId('advance');
    await expect(adv).toContainText('Rs 5,000 advance');
    await expect(adv).toContainText('non-refundable');
    await expect(page.getByTestId('reserve')).toHaveText(/Pay Rs 5,000 and reserve for 8/);
    await page.getByTestId('reserve').click();
    await expect(page.getByRole('dialog').getByText(/Rs 5,000 advance, which is non-refundable/)).toBeVisible();
  });

  test('rate a delivered order once, with no tip', async ({ page }) => {
    await page.goto('/orders');
    const row = page
      .getByTestId('past-order')
      .filter({ has: page.getByRole('button', { name: 'Rate order' }) })
      .first();
    await row.getByRole('button', { name: 'Rate order' }).click();
    const sheet = page.getByRole('dialog');
    await expect(sheet.getByText(/tip/i)).toHaveCount(0);
    await sheet.getByRole('radiogroup', { name: 'Store rating' }).getByRole('radio', { name: '4 stars' }).click();
    await sheet.getByTestId('rate-submit').click();
    await expect(page.getByText('Thanks for rating.')).toBeVisible();
    await expect(page.getByTestId('past-order').filter({ hasText: 'Rated 4' })).toHaveCount(1);
  });
});
