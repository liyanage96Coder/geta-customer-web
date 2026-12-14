/** Store and offer cards. No hooks, so server and client components can both render them. */
import Link from 'next/link';
import type { Offer, OutletCard } from '@/contract/schemas';
import { Icon, StarRow } from '@/components/ui/icon';
import { formatKm, formatLKR } from '@/lib/money';
import { storePath } from '@/lib/paths';
import { openStateLabel, wallClock12 } from '@/lib/time';
import { ItemImage } from './item-image';

/** The delivery line exactly as the API quoted it for this point. */
export function deliveryLine(d: OutletCard['delivery'], located: boolean): string | null {
  if (!located) return 'Set an address to see delivery';
  if (!d) return null;
  const fee = formatLKR(d.feeMinor, { free: 'free' });
  if (d.mode === 'geta') return `Geta delivery ${fee}${d.distanceKm ? ` · ${d.distanceKm} km` : ''}`;
  return `Store delivery ${fee}${d.radiusKm ? ` · within ${d.radiusKm} km` : ''}`;
}

export function offerHeadline(o: Pick<Offer, 'type' | 'percentBps' | 'amountMinor'>): string {
  switch (o.type) {
    case 'percent':
      return o.percentBps ? `${o.percentBps / 100}% off` : 'Discount';
    case 'fixed':
      return o.amountMinor ? `${formatLKR(o.amountMinor)} off` : 'Discount';
    case 'bogo':
      return 'Buy 1 get 1';
    case 'free_delivery':
      return 'Free delivery';
  }
}

export function StoreCard({ o, located, eager }: { o: OutletCard; located: boolean; eager?: boolean }) {
  const line = deliveryLine(o.delivery, located);
  return (
    <Link className="sc" href={storePath(o.storefrontKind, o.slug)} data-testid="store-card">
      <div className="bn">
        <ItemImage src={o.coverUrl} alt="" eager={eager} />
        {o.canOrder ? null : <div className="shut">{openStateLabel(o)}</div>}
      </div>
      <div className="bd">
        <b>{o.name}</b>
        <div className="mt">
          <StarRow rating={o.ratingAvg} count={o.ratingCount} />
          {o.area ? (
            <>
              <span aria-hidden="true">·</span>
              <span>{o.area}</span>
            </>
          ) : null}
          {o.etaMinutes ? (
            <>
              <span aria-hidden="true">·</span>
              <span>
                {o.etaMinutes.min}–{o.etaMinutes.max} min
              </span>
            </>
          ) : o.distanceM !== null && located ? (
            <>
              <span aria-hidden="true">·</span>
              <span>{formatKm(o.distanceM)}</span>
            </>
          ) : null}
        </div>
        {line ? (
          <div className="mt">
            <Icon name="bike" size="s" />
            <span>{line}</span>
          </div>
        ) : null}
        {o.topOffer ? (
          <div className="ofr">
            <Icon name="tag" size="s" /> {o.topOffer.name}
          </div>
        ) : null}
      </div>
    </Link>
  );
}

export function OfferCard({ o }: { o: Offer }) {
  const body = (
    <>
      {o.outletName ? (
        <div className="row">
          <span>
            <b>{o.outletName}</b>
            {o.outletArea ? <div className="mu sm">{o.outletArea}</div> : null}
          </span>
        </div>
      ) : null}
      <div className="hd2">{offerHeadline(o)}</div>
      <div className="sm">{o.name}</div>
      <div className="row wr sm mu">
        {o.code ? <span className="code">{o.code}</span> : <span className="pill ok">Automatic</span>}
        {o.minSubtotalMinor ? <span>· over {formatLKR(o.minSubtotalMinor)}</span> : null}
        {o.dailyFrom && o.dailyTo ? (
          <span>
            · {wallClock12(o.dailyFrom)}–{wallClock12(o.dailyTo)}
          </span>
        ) : null}
        {o.newCustomersOnly ? <span>· first order only</span> : null}
        {o.liveNow === false ? <span>· not running right now</span> : null}
      </div>
    </>
  );
  return o.outletSlug && o.storefrontKind ? (
    <Link className="oc" href={storePath(o.storefrontKind, o.outletSlug)} data-testid="offer-card">
      {body}
    </Link>
  ) : (
    <div className="oc" data-testid="offer-card">
      {body}
    </div>
  );
}
