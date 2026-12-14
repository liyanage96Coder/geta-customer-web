import { expect, test } from '@playwright/test';

test('every notification template previews with no rule problems', async ({ page }) => {
  const errors: string[] = [];
  // Playwright's own frame probing trips the sandbox (no scripts allowed in previews); that is expected.
  page.on('console', (m) => m.type() === 'error' && !m.text().includes('about:srcdoc') && errors.push(m.text()));
  await page.goto('/dev/emails');
  await expect(page.getByRole('heading', { name: 'Notification templates' })).toBeVisible();
  await expect(page.getByTestId('template')).toHaveCount(27);
  await expect(page.locator('.ferr')).toHaveCount(0);
  const receipt = page.frameLocator('iframe[title="order.receipt email, default"]');
  await expect(receipt.getByText('Your receipt from Cafe Shaze')).toBeVisible();
  await expect(receipt.getByText('None', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
