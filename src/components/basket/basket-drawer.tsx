'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Drawer } from '@/components/ui/sheet';
import { Icon } from '@/components/ui/icon';
import { useAuth } from '@/lib/auth-store';
import { useBaskets, type Basket } from '@/lib/basket/store';
import { useAddresses } from '@/lib/hooks';
import { formatLKR } from '@/lib/money';
import { useQuote } from '@/lib/quote';
import { useUI } from '@/lib/ui-store';
import { QuoteLineRow, QuoteProblem, QuoteTotals } from './quote-parts';

const storeHref = (b: Pick<Basket, 'kind' | 'slug'>) => `/${b.kind === 'market' ? 'market' : 'restaurant'}/${b.slug}`;

export function BasketDrawer() {
  const open = useUI((s) => s.drawer);
  const close = useUI((s) => s.closeDrawer);
  const preferred = useUI((s) => s.drawerOutletId);
  const openDrawer = useUI((s) => s.openDrawer);
  const openOverlay = useUI((s) => s.open);
  const baskets = useBaskets((s) => s.baskets);
  const setQty = useBaskets((s) => s.setQty);
  const signedIn = useAuth((s) => s.signedIn);
  const addresses = useAddresses();
  const router = useRouter();
  const list = Object.values(baskets).sort((a, b) => b.updatedAt - a.updatedAt);
  const b = list.find((x) => x.outletId === preferred) ?? list[0];
  const def = addresses.data?.find((a) => a.isDefault) ?? addresses.data?.[0];
  const quote = useQuote(b, { orderType: def ? 'delivery' : 'pickup', addressId: def?.id }, open);
  const q = quote.data && quote.data.outletId === b?.outletId ? quote.data : undefined;

  const checkoutHref = b ? `/checkout?store=${b.outletId}` : '/';
  return (
    <Drawer
      open={open}
      onOpenChange={(o) => !o && close()}
      title="Your basket"
      footer={
        b ? (
          <>
            <button
              type="button"
              className="btn p big w"
              data-testid="drawer-checkout"
              onClick={() => {
                close();
                if (!signedIn) openOverlay({ type: 'signin', then: checkoutHref });
                else router.push(checkoutHref);
              }}
            >
              Checkout{q ? ` · ${formatLKR(q.totalMinor)}` : ''}
            </button>
            <Link className="btn g0 w s" href={storeHref(b)} onClick={close}>
              Add more from {b.outletName}
            </Link>
          </>
        ) : null
      }
    >
      {!b ? (
        <div className="empty">
          <b>Nothing in here yet</b>
          <span>Pick a market or a restaurant and add a few things.</span>
          <Link className="btn p" href="/" onClick={close}>
            Browse Geta
          </Link>
        </div>
      ) : (
        <>
          {list.length > 1 ? (
            <>
              <div className="chips" role="tablist" aria-label="Your baskets">
                {list.map((x) => (
                  <button
                    key={x.outletId}
                    type="button"
                    role="tab"
                    aria-selected={x.outletId === b.outletId}
                    className={`chip ${x.outletId === b.outletId ? 'on' : ''}`}
                    onClick={() => openDrawer(x.outletId)}
                  >
                    {x.outletName} · {x.lines.reduce((n, l) => n + l.qty, 0)}
                  </button>
                ))}
              </div>
              <p className="mu xs" style={{ margin: 0 }}>
                One basket per store. Each store packs and sends its own order.
              </p>
            </>
          ) : null}
          <div className="row">
            <div style={{ flex: 1 }}>
              <b>{b.outletName}</b>
              <div className="mu sm">{def ? `Delivering to ${def.label}` : signedIn ? 'Collection, or add an address for delivery' : ''}</div>
            </div>
          </div>
          <div>
            {b.lines.map((l, i) => {
              const ql = q?.lines[i];
              const stepper = (
                <div className="row" style={{ marginTop: 6 }}>
                  <span className="qty" role="group" aria-label={`Quantity of ${l.name}`}>
                    <button
                      type="button"
                      onClick={() => setQty(b.outletId, l.key, l.qty - 1)}
                      aria-label={l.qty === 1 ? `Remove ${l.name}` : `One fewer ${l.name}`}
                    >
                      <Icon name={l.qty === 1 ? 'trash' : 'minus'} size="s" />
                    </button>
                    <b aria-live="polite">{l.qty}</b>
                    <button type="button" onClick={() => setQty(b.outletId, l.key, l.qty + 1)} aria-label={`One more ${l.name}`}>
                      <Icon name="plus" size="s" />
                    </button>
                  </span>
                </div>
              );
              if (ql && ql.variantId === l.variantId)
                return (
                  <QuoteLineRow key={l.key} l={ql}>
                    {stepper}
                  </QuoteLineRow>
                );
              return (
                <div className="li" key={l.key}>
                  <div style={{ flex: 1 }}>
                    <b>{l.name}</b>
                    {l.variantLabel ? <span className="mu sm"> · {l.variantLabel}</span> : null}
                    {l.addonNames.length ? <div className="mu xs">{l.addonNames.join(', ')}</div> : null}
                    {l.note ? <div className="mu xs">&ldquo;{l.note}&rdquo;</div> : null}
                    {stepper}
                  </div>
                </div>
              );
            })}
          </div>
          {!signedIn ? (
            <p className="hint" style={{ margin: 0 }}>
              Sign in at checkout to see your total, delivery and offers. They&rsquo;re worked out by the store for your address.
            </p>
          ) : quote.isError ? (
            <QuoteProblem error={quote.error} />
          ) : q ? (
            <>
              <QuoteTotals q={q} />
              {q.minimumShortfallMinor && q.minimumShortfallMinor > 0n ? (
                <div className="hint" data-testid="shortfall">
                  Add {formatLKR(q.minimumShortfallMinor)} more for delivery from this store.
                </div>
              ) : null}
            </>
          ) : (
            <div className="skel" style={{ height: 120 }} aria-label="Working out your total" />
          )}
        </>
      )}
    </Drawer>
  );
}
