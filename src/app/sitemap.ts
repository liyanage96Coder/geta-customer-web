import type { MetadataRoute } from 'next';
import { serverGet } from '@/server/api';
import { COLOMBO } from '@/server/discovery';
import { storePath } from '@/lib/paths';

// Rendered on request (the API isn't reachable at build time); the store list itself is fetch-cached for an hour.
export const dynamic = 'force-dynamic';

/**
 * Store pages for search engines. The backend has no "all stores" list yet (contract gap), so this
 * asks for stores around central Colombo with a wide radius.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  const fixed: MetadataRoute.Sitemap = ['/', '/offers', '/legal/terms', '/legal/privacy'].map((p) => ({
    url: `${site}${p}`,
    changeFrequency: 'daily',
    priority: p === '/' ? 1 : 0.5,
  }));
  try {
    const page = await serverGet('outlets', { query: { lat: COLOMBO.lat, lng: COLOMBO.lng, radiusKm: 100, limit: 500 }, revalidate: 3600 });
    return [...fixed, ...page.items.map((o) => ({ url: `${site}${storePath(o.storefrontKind, o.slug)}`, changeFrequency: 'daily' as const, priority: 0.8 }))];
  } catch {
    return fixed;
  }
}
