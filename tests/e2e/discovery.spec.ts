import { expect, test } from '@playwright/test';

test.describe('discovery and storefronts', () => {
  test('@smoke home lists markets and restaurants, and filters', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 2, name: 'Markets' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Restaurants' })).toBeVisible();
    await expect(page.getByTestId('store-card').filter({ hasText: 'MKB Supermart' })).toBeVisible();
    await page.getByRole('radio', { name: 'Restaurants' }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Markets' })).toBeHidden();
    await expect(page.getByTestId('store-card').filter({ hasText: 'Cafe Shaze' })).toBeVisible();
  });

  test('@smoke unknown stores and wrong kind are real 404s', async ({ page }) => {
    for (const path of ['/market/no-such-store', '/restaurant/mkb-supermart', '/market/cafe-shaze', '/nonsense']) {
      const res = await page.goto(path);
      expect(res?.status(), path).toBe(404);
      await expect(page.getByText('No store at that address')).toBeVisible();
    }
  });

  test('restaurant menu shows sold-out and out-of-hours items as unavailable', async ({ page }) => {
    await page.goto('/restaurant/cafe-shaze');
    await expect(page.getByRole('heading', { level: 1, name: /Cafe Shaze/ })).toBeVisible();
    // MOCK_TIME pins Colombo to 13:00: breakfast is over, lunch is on, Faluda is sold out.
    await expect(page.getByRole('button', { name: /Egg Hoppers/ })).toBeDisabled();
    await expect(page.getByRole('button', { name: /^Faluda\b.*Sold out/ })).toBeDisabled();
    await expect(page.getByRole('button', { name: /^Lamprais\b/ })).toBeEnabled();
    await expect(page.getByRole('tab', { name: 'Reserve a table' })).toBeVisible();
  });

  test('a market has Shop and Info tabs, and shows its minimum', async ({ page }) => {
    await page.goto('/market/mkb-supermart');
    await expect(page.getByRole('tab', { name: 'Shop' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tab', { name: 'Reserve a table' })).toHaveCount(0);
    await expect(page.getByText('Rs 1,500 minimum for delivery')).toBeVisible();
    await page.getByRole('tab', { name: 'Info' }).click();
    await expect(page).toHaveURL(/tab=info/);
    await expect(page.getByText('This store’s address on Geta')).toBeVisible();
  });

  test('a paused store can be browsed but not ordered from', async ({ page }) => {
    await page.goto('/market/keells-super-nugegoda');
    await expect(page.getByTestId('store-unavailable')).toContainText('isn’t taking Geta orders right now');
  });

  test('guest adds an item and sees it in the basket without totals', async ({ page }) => {
    await page.goto('/restaurant/cafe-shaze');
    await page.getByRole('button', { name: /^Lamprais\b/ }).click();
    const sheet = page.getByRole('dialog');
    await expect(sheet.getByRole('heading', { name: 'Lamprais' })).toBeVisible();
    await sheet.getByRole('button', { name: /Add to basket · Rs/ }).click();
    await expect(sheet).toBeHidden();
    await page.getByRole('button', { name: /Basket, 1 item/ }).click();
    const drawer = page.getByRole('dialog');
    await expect(drawer.getByText('Lamprais')).toBeVisible();
    await expect(drawer.getByText(/Sign in at checkout to see your total/)).toBeVisible();
  });

  test('search finds items and opens them in their store', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('searchbox', { name: 'Search Geta' }).or(page.getByLabel('Search Geta')).fill('kottu');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/search\?q=kottu/);
    await page.getByTestId('search-item').filter({ hasText: 'Chicken Kottu' }).click();
    await expect(page).toHaveURL(/\/restaurant\/cafe-shaze\?item=/);
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Chicken Kottu' })).toBeVisible();
  });

  test('offers page shows codes and automatic offers', async ({ page }) => {
    await page.goto('/offers');
    await expect(page.getByTestId('offer-card').filter({ hasText: 'FRESH10' })).toBeVisible();
    await expect(page.getByTestId('offer-card').filter({ hasText: 'Automatic' }).first()).toBeVisible();
  });

  test('SEO: store metadata, JSON-LD, Open Graph, sitemap and robots', async ({ page, request }) => {
    await page.goto('/restaurant/cafe-shaze');
    await expect(page).toHaveTitle(/Cafe Shaze/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/restaurant\/cafe-shaze$/);
    const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? '{}');
    expect(ld['@type']).toBe('Restaurant');
    expect(ld.acceptsReservations).toBe(true);
    await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
    const og = await request.get('/restaurant/cafe-shaze/opengraph-image');
    expect(og.headers()['content-type']).toContain('image/png');
    expect(await (await request.get('/sitemap.xml')).text()).toContain('/market/mkb-supermart');
    expect(await (await request.get('/robots.txt')).text()).toContain('Disallow: /account');
  });
});
