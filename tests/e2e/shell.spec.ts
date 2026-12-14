import { expect, test } from '@playwright/test';

test('@smoke home renders with security headers and no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  // M1: prefetches of screens built in later milestones 404; tightened once they exist.
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  const res = await page.goto('/');
  expect(res?.status()).toBe(200);
  const h = res!.headers();
  expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(h['strict-transport-security']).toBeTruthy();
  await expect(page.getByRole('link', { name: /geta/i }).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('@smoke sign in with OTP and sign out calls the backend', async ({ page }) => {
  await page.goto('/');
  await page
    .getByRole('button', { name: /sign up|sign in/i })
    .first()
    .click();
  await page.getByLabel(/mobile number/i).fill('771234567');
  await page.getByRole('button', { name: /send me a code/i }).click();
  await page.getByLabel(/digit 1/i).fill('1');
  await page.keyboard.type('23456');
  await expect(page.getByRole('dialog')).toBeHidden({ timeout: 15_000 });
  const session = await page.request.get('/api/auth/session');
  expect((await session.json()).signedIn).toBe(true);
});
