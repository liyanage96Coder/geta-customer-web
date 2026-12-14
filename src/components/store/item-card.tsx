'use client';
/** One item in a store grid. Prices are the API's; "from" is the lowest variant price, not a sum. */
import type { MenuItem } from '@/contract/schemas';
import { Icon } from '@/components/ui/icon';
import { formatLKR } from '@/lib/money';
import { windowLabel } from '@/lib/time';
import { ItemImage } from './item-image';
import { variantName } from './variant-name';

export function itemOffLabel(item: MenuItem, now?: Date): string | null {
  if (!item.variants.some((v) => v.available)) return 'Sold out';
  if (!item.availableNow) return windowLabel(item.availableFrom, item.availableUntil, false, now) ?? 'Not available now';
  return null;
}

export function fromPrice(item: MenuItem): bigint | null {
  const prices = item.variants.filter((v) => v.available).map((v) => v.priceMinor);
  const all = prices.length ? prices : item.variants.map((v) => v.priceMinor);
  return all.length ? all.reduce((a, b) => (b < a ? b : a)) : null;
}

export function ItemCard({ item, onOpen, now }: { item: MenuItem; onOpen?: () => void; now?: Date }) {
  const off = itemOffLabel(item, now);
  const price = fromPrice(item);
  const desc = item.description ?? (item.variants.length > 1 ? item.variants.map(variantName).join(' · ') : '');
  return (
    <button type="button" className={`ic2 ${off ? 'off' : ''}`} onClick={onOpen} disabled={!!off} data-testid="item-card" data-focus-key={`item-${item.id}`}>
      <div className="gl">
        <ItemImage src={item.imageUrl} alt="" />
      </div>
      <b>{item.name}</b>
      {desc ? <div className="ds">{desc}</div> : null}
      <div className="pr">
        {item.variants.length > 1 ? (
          <span className="mu sm" style={{ fontWeight: 600 }}>
            from
          </span>
        ) : null}{' '}
        {price !== null ? formatLKR(price) : null}
        {off ? (
          <span className="pill bd" style={{ marginLeft: 'auto' }}>
            {off}
          </span>
        ) : (
          <span className="add" aria-hidden="true">
            <Icon name="plus" size="s" />
          </span>
        )}
      </div>
    </button>
  );
}
