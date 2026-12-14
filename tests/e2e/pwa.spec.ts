import { expect, test } from '@playwright/test';

test('PWA: manifest, app-shell service worker, offline page, and no API caching', async ({ page, context }) => {
  const m = await (await page.request.get('/manifest.webmanifest')).json();
  expect(m.display).toBe('standalone');
  expect(m.icons.map((i: { sizes: string }) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
  expect(m.icons.some((i: { purpose: string }) => i.purpose === 'maskable')).toBe(true);

  await page.goto('/');
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.active, null, { timeout: 15_000 });
  await page.reload(); // now controlled
  await page.goto('/restaurant/cafe-shaze');

  const cached = await page.evaluate(async () => {
    const keys = await caches.keys();
    const urls: string[] = [];
    for (const k of keys) for (const r of await (await caches.open(k)).keys()) urls.push(new URL(r.url).pathname);
    return urls;
  });
  expect(cached).toContain('/offline');
  expect(cached.some((u) => u.startsWith('/_next/static/'))).toBe(true);
  expect(cached.filter((u) => u.startsWith('/api/') || u === '/' || u.startsWith('/restaurant/') || u.startsWith('/orders'))).toEqual([]);

  await context.setOffline(true);
  await page.goto('/offers').catch(() => undefined);
  await expect(page.getByText('You’re offline')).toBeVisible();
  await context.setOffline(false);
});
