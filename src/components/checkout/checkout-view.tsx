'use client';
/**
 * Checkout. Every figure is the API's quote; this screen only chooses inputs (how, where, how to
 * pay, codes, note) and places the order once, with an Idempotency-Key tied to the quote so a
 * double click or a retry can never place two orders.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useConfig } from '@/components/providers/config';
import { Icon } from '@/components/ui/icon';
import { Empty, ErrorState, Skeleton } from '@/components/ui/states';
import { toast, toastError } from '@/components/ui/toast';
import { QuoteLineRow, QuoteProblem, QuoteTotals } from '@/components/basket/quote-parts';
import { call, newIdempotencyKey } from '@/lib/api/client';
import { useAuth } from '@/lib/auth-store';
import { useBaskets } from '@/lib/basket/store';
import { useAddresses, useCards } from '@/lib/hooks';
import { formatLKR } from '@/lib/money';
import { paymentProvider } from '@/lib/payments/provider';
import { isApiError, problemMessage } from '@/lib/problems';
import { qk } from '@/lib/query-keys';
import { useQuote } from '@/lib/quote';
import { storePath } from '@/lib/paths';
import { openStateLabel, todaysHours } from '@/lib/time';
import { useUI } from '@/lib/ui-store';
import { useHydrated } from '@/lib/use-client';
import { radioArrows } from '@/lib/radio-keys';

type Pay = { method: 'card'; cardId: string } | { method: 'new-card' } | { method: 'cash' };

export function CheckoutView() {
  const hydrated = useHydrated();
  const params = useSearchParams();
  const router = useRouter();
  const qc = useQueryClient();
  const cfg = useConfig();
  const provider = useMemo(() => paymentProvider(cfg), [cfg]);
  const signedIn = useAuth((s) => s.signedIn);
  const openOverlay = useUI((s) => s.open);
  const baskets = useBaskets((s) => s.baskets);
  const clearBasket = useBaskets((s) => s.clear);

  const storeId = params.get('store');
  const basket = (storeId ? baskets[storeId] : undefined) ?? Object.values(baskets).sort((a, b) => b.updatedAt - a.updatedAt)[0];
  const outletQ = useQuery({
    queryKey: ['outlet-id', basket?.outletId],
    queryFn: () => call('outlet', { params: { slugOrId: basket!.outletId } }),
    enabled: !!basket,
  });
  const outlet = outletQ.data;
  const addresses = useAddresses();
  const cards = useCards();

  const canDeliver = !!outlet && outlet.deliveryModes.length > 0;
  const canCollect = !!outlet && outlet.hasPickup;
  const [typeChoice, setType] = useState<'delivery' | 'pickup' | null>(null);
  const orderType: 'delivery' | 'pickup' = typeChoice ?? (canDeliver || !canCollect ? 'delivery' : 'pickup');
  const [addrChoice, setAddr] = useState<string | null>(null);
  const defAddr = addresses.data?.find((a) => a.isDefault) ?? addresses.data?.[0];
  const addressId = addrChoice && addresses.data?.some((a) => a.id === addrChoice) ? addrChoice : (defAddr?.id ?? null);
  const [codes, setCodes] = useState<string[]>([]);
  const [codeInput, setCodeInput] = useState('');
  const [note, setNote] = useState('');
  const [payChoice, setPay] = useState<Pay | null>(null);
  const [saveCard] = useState(true);
  const [reconfirm, setReconfirm] = useState<string | null>(null);

  const quote = useQuote(basket, { orderType, addressId, codes }, hydrated && signedIn);
  const q = quote.data && quote.data.outletId === basket?.outletId && quote.data.orderType === orderType ? quote.data : undefined;
  const methods = q?.paymentMethodsAllowed ?? (q?.codAvailable ? ['card', 'cash'] : ['card']);
  const defCard = cards.data?.find((c) => c.isDefault) ?? cards.data?.[0];
  const pay: Pay =
    payChoice && (payChoice.method !== 'cash' || methods.includes('cash'))
      ? payChoice
      : defCard
        ? { method: 'card', cardId: defCard.id }
        : { method: 'new-card' };

  // One key per quote: the same quote is only ever placed once, however many clicks or retries.
  const keyFor = useRef<{ quoteId: string; key: string } | null>(null);
  const idemKey = (quoteId: string) => {
    if (keyFor.current?.quoteId !== quoteId) keyFor.current = { quoteId, key: newIdempotencyKey() };
    return keyFor.current.key;
  };

  // Back from the card page after "Add a card".
  const handled = useRef(false);
  useEffect(() => {
    if (handled.current) return;
    const r = provider.readReturn(params);
    if (r?.kind !== 'card') return;
    handled.current = true;
    if (r.ok) {
      toast('Card saved to your Geta account.');
      void qc.invalidateQueries({ queryKey: qk.cards });
    } else toast('The card wasn’t saved. Try again or use another card.');
    const sp = new URLSearchParams(params.toString());
    sp.delete('card');
    router.replace(`/checkout?${sp}`, { scroll: false });
  }, [params, provider, qc, router]);

  // Delivery with no saved address: ask for one.
  const asked = useRef(false);
  useEffect(() => {
    if (!hydrated || !signedIn || asked.current || orderType !== 'delivery' || !addresses.data || addresses.data.length) return;
    asked.current = true;
    openOverlay({ type: 'address-new' });
  }, [hydrated, signedIn, orderType, addresses.data, openOverlay]);

  const place = useMutation({
    mutationFn: (quoteId: string) =>
      call('placeOrder', {
        idempotencyKey: idemKey(quoteId),
        body: {
          quoteId,
          paymentMethod: pay.method === 'cash' ? 'cash' : 'card',
          ...(pay.method === 'card' ? { savedCardId: pay.cardId } : {}),
          ...(pay.method === 'new-card' ? { saveCard } : {}),
          ...(note.trim() ? { note: note.trim() } : {}),
        },
      }),
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: qk.orders });
      if (r.paymentStatus === 'failed') {
        toast(r.failureReason ?? 'The payment didn’t go through. Try another card.');
        void qc.invalidateQueries({ queryKey: ['quote'] }); // that quote is spent; get a fresh one
        return;
      }
      if (r.paymentStatus === 'requires_action' && r.redirectUrl) {
        provider.redirect(r.redirectUrl); // basket is cleared when the order page sees ?payment=success
        return;
      }
      void fetch('/api/auth/session', { credentials: 'same-origin', cache: 'no-store' });
      if (basket) clearBasket(basket.outletId);
      router.push(`/orders/${r.orderId}?placed=1`);
    },
    onError: (e) => {
      if (isApiError(e) && e.code === 'quote_expired') {
        setReconfirm(
          e.details?.reason === 'price_changed'
            ? 'Prices changed since you opened checkout. Check the new total and place the order again.'
            : 'Your checkout timed out. Check the total and place the order again.',
        );
        void qc.invalidateQueries({ queryKey: ['quote'] });
        return;
      }
      if (isApiError(e) && e.code === 'quote_consumed') {
        toast('This basket was already ordered, maybe from another device. Check your orders.');
        void qc.invalidateQueries({ queryKey: qk.orders });
        return;
      }
      void qc.invalidateQueries({ queryKey: ['quote'] });
      toastError(e);
    },
  });

  if (!hydrated) return <Skeleton h={320} />;
  if (!basket)
    return (
      <Empty
        title="Your basket is empty"
        action={
          <Link className="btn p" href="/">
            Browse Geta
          </Link>
        }
      >
        Add something from a market or a restaurant first.
      </Empty>
    );
  if (!signedIn)
    return (
      <Empty
        title="Almost there"
        action={
          <button className="btn p" onClick={() => openOverlay({ type: 'signin', then: `/checkout?store=${basket.outletId}` })}>
            Continue
          </button>
        }
      >
        Sign in with your mobile number to place the order.
      </Empty>
    );
  if (outletQ.isError) return <ErrorState detail="We couldn’t load this store." retry={() => void outletQ.refetch()} />;

  const market = basket.kind === 'market';
  const shortfall = q?.minimumShortfallMinor ?? 0n;
  const lineProblem = q?.lines.some((l) => l.problem);
  const storeClosed = q?.canOrder === false || (outlet && !outlet.canOrder);
  const blocked =
    !q ||
    quote.isFetching ||
    place.isPending ||
    shortfall > 0n ||
    !!lineProblem ||
    !!storeClosed ||
    (orderType === 'delivery' && !addressId) ||
    (pay.method === 'cash' && !methods.includes('cash'));

  return (
    <>
      <div className="row wr">
        <Link className="btn g0 s" href={storePath(basket.kind, basket.slug)}>
          <Icon name="lt" size="s" /> Back to {basket.outletName}
        </Link>
      </div>
      <h1>Checkout</h1>
      <div className="c2">
        <div className="sec">
          <section className="card" aria-labelledby="co-how">
            <h3 id="co-how">1 · How do you want it</h3>
            <div className="chips" role="radiogroup" onKeyDown={radioArrows} aria-label="Delivery or collection">
              {canDeliver ? (
                <button
                  type="button"
                  role="radio"
                  aria-checked={orderType === 'delivery'}
                  className={`chip ${orderType === 'delivery' ? 'on' : ''}`}
                  onClick={() => setType('delivery')}
                >
                  <Icon name="bike" size="s" /> Delivery
                </button>
              ) : null}
              {canCollect ? (
                <button
                  type="button"
                  role="radio"
                  aria-checked={orderType === 'pickup'}
                  className={`chip ${orderType === 'pickup' ? 'on' : ''}`}
                  onClick={() => setType('pickup')}
                >
                  <Icon name="store" size="s" /> I’ll collect it
                </button>
              ) : null}
            </div>
            {orderType === 'delivery' ? (
              <div style={{ marginTop: 14, display: 'grid', gap: 8 }} role="radiogroup" aria-label="Deliver to">
                {addresses.data?.length ? (
                  addresses.data.map((a) => (
                    <label key={a.id} className={`opt ${addressId === a.id ? 'on' : ''}`}>
                      <input type="radio" name="addr" checked={addressId === a.id} onChange={() => setAddr(a.id)} />
                      <span>
                        <b>{a.label ?? 'Address'}</b>
                        <small>{[a.line1, a.area].filter(Boolean).join(', ')}</small>
                      </span>
                    </label>
                  ))
                ) : addresses.isLoading ? (
                  <Skeleton h={52} />
                ) : (
                  <div className="hint">No address saved yet.</div>
                )}
                <div>
                  <button type="button" className="btn s" onClick={() => openOverlay({ type: 'address-new' })}>
                    <Icon name="plus" size="s" /> Add an address
                  </button>
                </div>
              </div>
            ) : outlet ? (
              <div className="tl" style={{ marginTop: 10 }}>
                <Icon name="store" />
                <div>
                  <b>{outlet.name}</b>
                  <small>
                    {outlet.addressLine} · {todaysHours(outlet.hours)}
                  </small>
                </div>
              </div>
            ) : null}
          </section>

          <section className="card" aria-labelledby="co-pay">
            <h3 id="co-pay">2 · Payment</h3>
            <div style={{ display: 'grid', gap: 8 }} role="radiogroup" aria-label="Payment">
              {cards.data?.map((c) => (
                <label key={c.id} className={`opt ${pay.method === 'card' && pay.cardId === c.id ? 'on' : ''}`}>
                  <input
                    type="radio"
                    name="pay"
                    checked={pay.method === 'card' && pay.cardId === c.id}
                    onChange={() => setPay({ method: 'card', cardId: c.id })}
                  />
                  <span className="row" style={{ width: '100%' }}>
                    <span style={{ flex: 1 }}>
                      <b>
                        {c.brand} ending {c.last4}
                      </b>
                      <small>
                        Expires {String(c.expMonth).padStart(2, '0')}/{String(c.expYear).slice(-2)}
                      </small>
                    </span>
                    <Icon name="card" />
                  </span>
                </label>
              ))}
              <label className={`opt ${pay.method === 'new-card' ? 'on' : ''}`}>
                <input type="radio" name="pay" checked={pay.method === 'new-card'} onChange={() => setPay({ method: 'new-card' })} />
                <span>
                  <b>{cards.data?.length ? 'Pay with another card' : 'Pay by card'}</b>
                  <small>You’ll type the card on the payment provider’s secure page. Geta never sees the number.</small>
                </span>
              </label>
              {pay.method === 'new-card' ? (
                <label className="row sm" style={{ paddingLeft: 4 }}>
                </label>
              ) : null}
              {methods.includes('cash') ? (
                <label className={`opt ${pay.method === 'cash' ? 'on' : ''}`}>
                  <input type="radio" name="pay" checked={pay.method === 'cash'} onChange={() => setPay({ method: 'cash' })} />
                  <span>
                    <b>{orderType === 'pickup' ? 'Cash when you collect' : 'Cash on delivery'}</b>
                    <small>{orderType === 'pickup' ? 'Pay at the counter.' : 'Pay the rider at the door. Card is faster and lets you track the charge.'}</small>
                  </span>
                </label>
              ) : null}
            </div>
            {q?.cardChargeNote && pay.method !== 'cash' ? (
              <p className="mu xs" style={{ margin: '10px 0 0' }}>
                {q.cardChargeNote}
              </p>
            ) : null}
          </section>

          <section className="card" aria-labelledby="co-else">
            <h3 id="co-else">3 · Anything else</h3>
            <label className="f">
              Note for the {market ? 'picker' : 'kitchen'} or rider
              <textarea
                className="in"
                value={note}
                maxLength={500}
                onChange={(e) => setNote(e.target.value)}
                placeholder={market ? 'Ripe bananas please, and no plastic bags.' : 'Less chilli. Call when you reach the gate.'}
              />
            </label>
            <form
              className="f"
              style={{ marginTop: 12 }}
              onSubmit={(e) => {
                e.preventDefault();
                const c = codeInput.trim().toUpperCase();
                if (c && !codes.includes(c)) setCodes([...codes, c].slice(-5));
                setCodeInput('');
              }}
            >
              <label htmlFor="code">Offer code</label>
              <div className="row" style={{ flexWrap: 'nowrap' }}>
                <input
                  id="code"
                  className="in"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="FRESH10"
                  style={{ textTransform: 'uppercase' }}
                  autoComplete="off"
                />
                <button className="btn" disabled={!codeInput.trim()}>
                  Apply
                </button>
              </div>
            </form>
            {codes.length ? (
              <div className="row wr" style={{ marginTop: 10 }}>
                {codes.map((c) => (
                  <span key={c} className="pill or">
                    <Icon name="tag" size="s" /> {c}
                    <button
                      type="button"
                      className="btn g0 ico s"
                      style={{ minHeight: 24, minWidth: 24, padding: 0 }}
                      aria-label={`Remove code ${c}`}
                      onClick={() => setCodes(codes.filter((x) => x !== c))}
                    >
                      <Icon name="x" size="s" />
                    </button>
                  </span>
                ))}
              </div>
            ) : null}
            {q?.promoNotAppliedReason ? (
              <p className="ferr" role="alert" data-testid="promo-reason">
                {problemMessage({ code: q.promoNotAppliedReason })}
              </p>
            ) : null}
          </section>
        </div>

        <div className="sec sticky">
          <section className="card" aria-labelledby="co-sum" aria-busy={quote.isFetching}>
            <h3 id="co-sum">{basket.outletName}</h3>
            {q ? (
              <>
                {q.lines.map((l) => (
                  <QuoteLineRow key={l.key} l={l} />
                ))}
                <div style={{ marginTop: 14 }}>
                  <QuoteTotals q={q} checkout />
                </div>
              </>
            ) : quote.isError ? null : orderType === 'delivery' && !addressId ? (
              <p className="mu sm">Add an address to see your total.</p>
            ) : (
              <Skeleton h={160} />
            )}
            <QuoteProblem error={quote.error} />
            {q && shortfall > 0n ? (
              <div className="hint" style={{ marginTop: 12 }} data-testid="shortfall">
                Add {formatLKR(shortfall)} more to reach this store’s {q.minimumMinor ? formatLKR(q.minimumMinor) : ''} minimum for delivery.
              </div>
            ) : null}
            {storeClosed ? (
              <div className="hint" style={{ marginTop: 12 }}>
                {basket.outletName} {outlet ? `is ${openStateLabel(outlet).toLowerCase()}` : 'isn’t taking orders right now'}, so the order can’t be sent.
              </div>
            ) : null}
            {reconfirm ? (
              <div className="hint" role="alert" style={{ marginTop: 12 }} data-testid="reconfirm">
                {reconfirm}
              </div>
            ) : null}
            <button
              type="button"
              className="btn p big w"
              style={{ marginTop: 14 }}
              disabled={blocked}
              data-testid="place-order"
              onClick={() => {
                if (!q || place.isPending) return;
                setReconfirm(null);
                place.mutate(q.quoteId);
              }}
            >
              <Icon name="check" /> {place.isPending ? 'Placing your order…' : `Place order${q ? ` · ${formatLKR(q.totalMinor)}` : ''}`}
            </button>
            <p className="mu xs" style={{ margin: '10px 0 0' }}>
              {q?.pricesIncludeTax === false ? 'Taxes are shown above.' : 'Prices include taxes.'}{' '}
              {q?.deliveryMode === 'geta' && orderType === 'delivery'
                ? 'The delivery fee goes to your rider in full.'
                : orderType === 'delivery'
                  ? `The delivery charge goes to ${basket.outletName}.`
                  : ''}{' '}
              Geta takes no commission from the store.
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
