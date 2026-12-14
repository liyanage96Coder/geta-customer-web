'use client';
/** Figures from a server quote. These components format; they never add anything up. */
import type { Quote, QuoteLine } from '@/contract/schemas';
import { formatKm, formatLKR, formatQty } from '@/lib/money';
import { isApiError, problemMessage } from '@/lib/problems';

export function deliveryLabel(q: Pick<Quote, 'orderType' | 'deliveryMode' | 'distanceM'>) {
  if (q.orderType === 'pickup') return 'Collection';
  if (q.deliveryMode === 'geta') return `Geta delivery${q.distanceM ? ' · ' + formatKm(q.distanceM) : ''}`;
  return 'Store delivery · flat';
}

export function QuoteTotals({ q, checkout }: { q: Quote; checkout?: boolean }) {
  const offers = q.appliedOffers ?? [];
  return (
    <div className="tot" data-testid="quote-totals">
      <div>
        <span className="g sp">Items</span>
        <span className="n" data-testid="q-items">
          {formatLKR(q.subtotalMinor)}
        </span>
      </div>
      {q.discountMinor > 0n ? (
        <div>
          <span className="g sp">{checkout ? 'Offers applied' : 'Offers'}</span>
          <span className="n ord" data-testid="q-discount">
            {formatLKR(q.discountMinor, { discount: true })}
          </span>
        </div>
      ) : null}
      <div>
        <span className="g sp">{checkout ? deliveryLabel(q) : q.orderType === 'pickup' ? 'Collection' : 'Delivery'}</span>
        <span className="n" data-testid="q-delivery">
          {formatLKR(q.deliveryFeeMinor, { free: q.orderType === 'pickup' ? 'Free' : 'Free' })}
        </span>
      </div>
      {checkout ? (
        <div>
          <span className="g sp">Service fee</span>
          <span className="n okc" data-testid="q-service">
            None
          </span>
        </div>
      ) : null}
      {q.taxMinor > 0n ? (
        <div>
          <span className="g sp">Tax</span>
          <span className="n">{formatLKR(q.taxMinor)}</span>
        </div>
      ) : null}
      <div className="big2">
        <span className="sp">{checkout ? 'To pay' : 'Total'}</span>
        <span className="n" data-testid="q-total">
          {formatLKR(q.totalMinor)}
        </span>
      </div>
      {offers.length ? (
        <p className="sm ord" style={{ margin: 0 }} data-testid="q-offers">
          {offers.map((o) => o.name).join(' · ')}
        </p>
      ) : null}
    </div>
  );
}

export function lineProblemText(l: QuoteLine) {
  if (!l.problem) return null;
  if (l.problem.code === 'out_of_stock') return 'Sold out. Remove it to continue.';
  if (l.problem.code === 'quantity_limit') return `${l.problem.detail ?? 'Not enough in stock'}. Lower the quantity to continue.`;
  return l.problem.detail ? `${l.problem.detail}. Remove it to continue.` : 'Not available now.';
}

export function QuoteLineRow({ l, children }: { l: QuoteLine; children?: React.ReactNode }) {
  const p = lineProblemText(l);
  return (
    <div className="li">
      <div style={{ flex: 1 }}>
        <b>
          {formatQty(l.qty)}× {l.name}
        </b>
        {l.variantLabel ? <span className="mu sm"> · {l.variantLabel}</span> : null}
        {l.addons.length ? <div className="mu xs">{l.addons.map((a) => a.name + (a.priceMinor ? ' +' + formatLKR(a.priceMinor) : '')).join(', ')}</div> : null}
        {l.note ? <div className="mu xs">&ldquo;{l.note}&rdquo;</div> : null}
        {p ? (
          <div className="ferr" role="alert">
            {p}
          </div>
        ) : null}
        {children}
      </div>
      <span className="n b">{formatLKR(l.lineTotalMinor)}</span>
    </div>
  );
}

/** Copy for quote failures (backend may fail a quote instead of returning a shortfall). */
export function QuoteProblem({ error }: { error: unknown }) {
  if (!error) return null;
  if (isApiError(error) && error.code === 'minimum_order') {
    const min = error.details?.minimumMinor;
    const sub = error.details?.subtotalMinor;
    return (
      <div className="hint" data-testid="shortfall">
        This store&rsquo;s minimum for delivery is {typeof min === 'bigint' ? formatLKR(min) : 'higher'}
        {typeof sub === 'bigint' ? `; your items come to ${formatLKR(sub)}` : ''}. Add a little more to continue.
      </div>
    );
  }
  return (
    <div className="hint bad" role="alert">
      {problemMessage(isApiError(error) ? error : null)}
    </div>
  );
}
