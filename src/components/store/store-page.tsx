/** Shared server page for /market/[slug] and /restaurant/[slug]. The URL's kind must match the store's. */
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import type { Outlet } from '@/contract/schemas';
import { serverGet, serverGetOrNull } from '@/server/api';
import { discoveryPoint } from '@/server/discovery';
import { storePath, type Kind } from '@/lib/paths';
import { StoreView } from './store-view';
import { ReservePanelLazy } from '@/components/reserve/reserve-lazy';

const site = () => process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export async function loadStore(kind: Kind, slug: string) {
  const { point, located } = await discoveryPoint();
  const outlet = await serverGetOrNull('outlet', { params: { slugOrId: slug }, query: located ? { lat: point.lat, lng: point.lng } : {}, revalidate: 30 });
  if (!outlet || outlet.storefrontKind !== kind || outlet.slug !== slug) return null;
  return { outlet, located };
}

export async function storeMetadata(kind: Kind, slug: string): Promise<Metadata> {
  const s = await loadStore(kind, slug);
  if (!s) return { title: 'No store at that address', robots: { index: false } };
  const o = s.outlet;
  const where = [o.area, o.city].filter(Boolean).join(', ');
  const what = kind === 'market' ? 'Order groceries' : o.hasReservations ? 'Order food or book a table' : 'Order food';
  const description = `${what} from ${o.name}${where ? ` in ${where}` : ''} on Geta. ${o.about ?? ''}`.trim().slice(0, 300);
  return {
    title: where ? `${o.name}, ${o.area ?? o.city}` : o.name,
    description,
    alternates: { canonical: storePath(kind, slug) },
    openGraph: { title: o.name, description, url: storePath(kind, slug), type: 'website' },
  };
}

const SCHEMA_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function storeJsonLd(o: Outlet) {
  const url = `${site()}${storePath(o.storefrontKind, o.slug)}`;
  return {
    '@context': 'https://schema.org',
    '@type': o.storefrontKind === 'market' ? 'GroceryStore' : o.merchantType === 'bakery' ? 'Bakery' : 'Restaurant',
    '@id': url,
    name: o.name,
    url,
    ...(o.coverUrl ? { image: o.coverUrl.startsWith('http') ? o.coverUrl : `${site()}${o.coverUrl}` } : {}),
    ...(o.phone ? { telephone: o.phone } : {}),
    ...(o.about ? { description: o.about } : {}),
    address: {
      '@type': 'PostalAddress',
      streetAddress: o.addressLine ?? undefined,
      addressLocality: o.area ?? undefined,
      addressRegion: o.city ?? undefined,
      addressCountry: 'LK',
    },
    ...(o.lat !== null && o.lng !== null ? { geo: { '@type': 'GeoCoordinates', latitude: o.lat, longitude: o.lng } } : {}),
    openingHoursSpecification: o.hours.map((h) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: SCHEMA_DAYS[h.dow],
      opens: h.opensAt,
      closes: h.closesAt,
    })),
    ...(o.ratingAvg && o.ratingCount
      ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: o.ratingAvg, ratingCount: o.ratingCount, bestRating: 5 } }
      : {}),
    ...(o.storefrontKind === 'restaurant' ? { hasMenu: url, acceptsReservations: o.hasReservations } : {}),
    priceRange: 'Rs',
  };
}

export async function StorePage({ kind, slug }: { kind: Kind; slug: string }) {
  const s = await loadStore(kind, slug);
  if (!s) notFound();
  const { outlet, located } = s;
  const [menu, offers, h] = await Promise.all([
    serverGet('menu', { params: { outletId: outlet.id }, revalidate: 30 }),
    serverGet('offers', { query: { outletId: outlet.id }, revalidate: 60 }),
    headers(),
  ]);
  const nonce = h.get('x-nonce') ?? undefined;
  // JSON-LD is data, not script; `<` is escaped so store text can't close the tag.
  const ld = JSON.stringify(storeJsonLd(outlet)).replace(/</g, '\\u003c');
  return (
    <>
      <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: ld }} />
      <StoreView
        initialOutlet={outlet}
        initialMenu={menu}
        offers={offers}
        located={located}
        siteHost={site()}
        reserve={outlet.hasReservations ? <ReservePanelLazy outletId={outlet.id} outletName={outlet.name} /> : null}
      />
    </>
  );
}
