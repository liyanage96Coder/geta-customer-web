'use client';
import Link from 'next/link';
import { useState } from 'react';
import type { Offer, OutletCard } from '@/contract/schemas';
import { Icon } from '@/components/ui/icon';
import { Empty } from '@/components/ui/states';
import { OfferCard, StoreCard } from '@/components/store/cards';
import { radioArrows } from '@/lib/radio-keys';

const FILTERS = ['Everything', 'Groceries', 'Restaurants', 'Open now', 'Offers'] as const;
type Filter = (typeof FILTERS)[number];

export function HomeLists({ outlets, offers, located, area }: { outlets: OutletCard[]; offers: Offer[]; located: boolean; area: string | null }) {
  const [f, setF] = useState<Filter>('Everything');
  const keep = (o: OutletCard) => (f === 'Open now' ? o.canOrder : f === 'Offers' ? !!o.topOffer : true);
  const markets = outlets.filter((o) => o.storefrontKind === 'market').filter(keep);
  const restaurants = outlets.filter((o) => o.storefrontKind === 'restaurant').filter(keep);
  const live = offers.filter((o) => o.liveNow !== false).slice(0, 3);
  return (
    <>
      <div className="chips" role="radiogroup" onKeyDown={radioArrows} aria-label="Show">
        {FILTERS.map((c) => (
          <button key={c} type="button" role="radio" aria-checked={f === c} className={`chip ${f === c ? 'on' : ''}`} onClick={() => setF(c)}>
            {c}
          </button>
        ))}
      </div>
      {live.length ? (
        <section className="sec" aria-labelledby="h-offers">
          <div className="sech">
            <h2 id="h-offers">Offers across Geta</h2>
            <Link className="btn s g0" href="/offers">
              See all <Icon name="rt" size="s" />
            </Link>
          </div>
          <div className="orow">
            {live.map((o) => (
              <OfferCard key={o.id} o={o} />
            ))}
          </div>
        </section>
      ) : null}
      {f !== 'Restaurants' ? (
        <section className="sec" aria-labelledby="h-markets">
          <div className="sech">
            <h2 id="h-markets">Markets</h2>
            <span className="mu sm">
              {markets.length} near {area ?? 'you'}
            </span>
          </div>
          {markets.length ? (
            <div className="grid">
              {markets.map((o, i) => (
                <StoreCard key={o.id} o={o} located={located} eager={i < 3} />
              ))}
            </div>
          ) : (
            <Empty title="No markets to show">Try another filter, or set an address closer to the stores.</Empty>
          )}
        </section>
      ) : null}
      {f !== 'Groceries' ? (
        <section className="sec" aria-labelledby="h-rest">
          <div className="sech">
            <h2 id="h-rest">Restaurants</h2>
            <span className="mu sm">Order in, or reserve a table</span>
          </div>
          {restaurants.length ? (
            <div className="grid">
              {restaurants.map((o) => (
                <StoreCard key={o.id} o={o} located={located} />
              ))}
            </div>
          ) : (
            <Empty title="No restaurants to show">Try another filter.</Empty>
          )}
        </section>
      ) : null}
    </>
  );
}
