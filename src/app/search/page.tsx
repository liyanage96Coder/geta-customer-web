import type { Metadata } from 'next';
import Link from 'next/link';
import { serverGet } from '@/server/api';
import { discoveryPoint } from '@/server/discovery';
import { Icon } from '@/components/ui/icon';
import { Empty } from '@/components/ui/states';
import { ItemImage } from '@/components/store/item-image';
import { formatKm, formatLKR } from '@/lib/money';
import { itemPath, storePath } from '@/lib/paths';

type Props = { searchParams: Promise<{ q?: string | string[] }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const q = String((await searchParams).q ?? '').trim();
  return { title: q ? `“${q}”` : 'Search', robots: { index: false, follow: true } };
}

export default async function Search({ searchParams }: Props) {
  const q = String((await searchParams).q ?? '')
    .trim()
    .slice(0, 100);
  if (q.length < 2)
    return (
      <div className="wrap">
        <Empty title="Search Geta">Try “kottu”, “milk” or “cafe”.</Empty>
      </div>
    );
  const { point, located } = await discoveryPoint();
  const hits = await serverGet('search', { query: { q, lat: point.lat, lng: point.lng, limit: 60 }, revalidate: 30 });
  const stores = hits.filter((h) => !h.itemId);
  const items = hits.filter((h) => h.itemId);
  return (
    <div className="wrap">
      <div className="sec">
        <h1>“{q}”</h1>
        <div className="mu sm" role="status">
          {stores.length} store{stores.length === 1 ? '' : 's'} · {items.length} item{items.length === 1 ? '' : 's'}
        </div>
      </div>
      {stores.length ? (
        <section className="sec" aria-labelledby="h-s">
          <h2 id="h-s">Stores</h2>
          <div className="grid">
            {stores.map((s) => (
              <Link key={s.outletId} className="sc" href={storePath(s.storefrontKind, s.outletSlug)} data-testid="search-store">
                <div className="bn">
                  <ItemImage src={s.imageUrl ?? null} alt="" />
                  {s.canOrder ? null : <div className="shut">Not taking orders now</div>}
                </div>
                <div className="bd">
                  <b>{s.outletName}</b>
                  <div className="mt">
                    <Icon name={s.storefrontKind === 'market' ? 'store' : 'table'} size="s" />
                    <span>{s.storefrontKind === 'market' ? 'Market' : 'Restaurant'}</span>
                    {located && s.distanceM !== null ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{formatKm(s.distanceM)}</span>
                      </>
                    ) : null}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
      {items.length ? (
        <section className="sec" aria-labelledby="h-i">
          <h2 id="h-i">Items</h2>
          <div className="grid it">
            {items.slice(0, 48).map((h) => (
              <div key={`${h.outletId}:${h.itemId}`}>
                <Link className={`ic2 ${h.canOrder ? '' : 'off'}`} href={itemPath(h.storefrontKind, h.outletSlug, h.itemId!)} data-testid="search-item">
                  <div className="gl">
                    <ItemImage src={h.imageUrl ?? null} alt="" />
                  </div>
                  <b>{h.itemName}</b>
                  <div className="pr">
                    {h.fromPriceMinor !== null && h.fromPriceMinor !== undefined ? formatLKR(h.fromPriceMinor) : null}
                    <span className="add" aria-hidden="true">
                      <Icon name="plus" size="s" />
                    </span>
                  </div>
                </Link>
                <div className="mu xs row" style={{ padding: '5px 4px 0', gap: 4 }}>
                  <Icon name="store" size="s" /> {h.outletName}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
      {!stores.length && !items.length ? (
        <Empty
          title="Nothing matched"
          action={
            <Link className="btn p" href="/">
              Back to Geta
            </Link>
          }
        >
          Try a shorter word, or browse the markets and restaurants on the home page.
        </Empty>
      ) : null}
    </div>
  );
}
