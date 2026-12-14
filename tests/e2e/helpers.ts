import { expect, type APIRequestContext, type Page } from '@playwright/test';

export const MOCK = `http://localhost:${process.env.E2E_MOCK_PORT ?? 8380}`;

/** Drive the mock backend's admin API (the store console / rider app stand-in). */
export async function mockAdmin(request: APIRequestContext, path: string, body: unknown = {}) {
  const r = await request.post(`${MOCK}/__mock/api/${path}`, { data: body });
  expect(r.ok(), `mock ${path}`).toBe(true);
  return r.json();
}

/** Sign in through our own auth routes (real cookies + CSRF), then reload so the server sees it. */
export async function signIn(page: Page, phone = '+94771234567') {
  if (!page.url().startsWith('http')) await page.goto('/');
  const csrf = (await page.context().cookies()).find((c) => c.name === 'geta_csrf')?.value ?? '';
  const headers = { 'x-csrf-token': csrf, origin: new URL(page.url()).origin };
  expect((await page.request.post('/api/auth/otp-request', { headers, data: { phone } })).ok()).toBe(true);
  const v = await page.request.post('/api/auth/otp-verify', { headers, data: { phone, code: '123456' } });
  expect(v.ok()).toBe(true);
  await page.reload();
}

export async function addItem(page: Page, storePath: string, item: RegExp | string, times = 1) {
  await page.goto(storePath);
  for (let i = 0; i < times; i++) {
    await page.getByRole('button', { name: item }).first().click();
    const sheet = page.getByRole('dialog');
    await sheet.getByRole('button', { name: /Add to basket/ }).click();
    await expect(sheet).toBeHidden();
  }
}

/** Wait until the page's live connection is up and its subscriptions are sent. */
export async function liveReady(page: Page) {
  await expect(page.locator('html[data-live="open"]')).toHaveCount(1, { timeout: 15_000 });
  await page.waitForTimeout(300);
}
