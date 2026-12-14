'use client';
/**
 * Tracking one order. Status, ETA, the 4-digit code and what the customer may do (cancel, rate)
 * all come from the API. Live via the order's STOMP queue and the rider topic; REST refetch on
 * reconnect, and polling while the socket is down.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { OrderStatusEvent, RiderLocationEvent, type OrderDetail } from '@/contract/schemas';
import { useConfig } from '@/components/providers/config';
import { Icon } from '@/components/ui/icon';
import { Sheet } from '@/components/ui/sheet';
import { Empty, ErrorState, Skeleton } from '@/components/ui/states';
import { toast, toastError } from '@/components/ui/toast';
import { call, newIdempotencyKey } from '@/lib/api/client';
import { useAuth } from '@/lib/auth-store';
import { useBaskets } from '@/lib/basket/store';
import { useOrder } from '@/lib/hooks';
import { formatLKR, formatKm, formatQty } from '@/lib/money';
import { isLive, statusText } from '@/lib/order-status';
import { paymentProvider } from '@/lib/payments/provider';
import { qk } from '@/lib/query-keys';
import { realtime } from '@/lib/realtime/socket';
import { useLive } from '@/lib/realtime/store';
import { ago, clockColombo, minutesUntil } from '@/lib/time';
import { useUI } from '@/lib/ui-store';
import { useNow } from '@/lib/use-client';
import { OrderMap } from './order-map';
import { RiderCard } from './rider-card';
import { Steps } from './steps';



export function OrderView({ id }: { id: string }) {
  const signedIn = useAuth((s) => s.signedIn);
  const openOverlay = useUI((s) => s.open);
  const q = useOrder(id);
  const o = q.data;
  const qc = useQueryClient();
  const params = useSearchParams();
  const router = useRouter();
  const cfg = useConfig();
  const provider = useMemo(() => paymentProvider(cfg), [cfg]);
  const clearBasket = useBaskets((s) => s.clear);
  const socket = useLive((s) => s.status);
  const rider = useLive((s) => s.riders[id]);
  const setRider = useLive((s) => s.setRider);
  const now = new Date(useNow(30_000));
  const [confirmCancel, setConfirmCancel] = useState(false);
  const live = !!o && isLive(o.status);
  const tracked = !!o?.delivery?.tracked && o.type === 'delivery';

  // Live updates for this order.
  useEffect(() => {
    if (!signedIn) return;
    const offs = [
      realtime.subscribe(`/queue/orders/${id}`, (raw) => {
        if (OrderStatusEvent.safeParse(raw).success) {
          void qc.invalidateQueries({ queryKey: qk.order(id) });
          void qc.invalidateQueries({ queryKey: qk.orders });
        }
      }),
    ];
    if (tracked)
      offs.push(
        realtime.subscribe(`/topic/order/${id}/rider`, (raw) => {
          const e = RiderLocationEvent.safeParse(raw);
          if (e.success)
            setRider(id, { lat: e.data.data.lat, lng: e.data.data.lng, at: e.data.data.at ?? new Date().toISOString(), version: e.data.data.version ?? 0 });
        }),
      );
    return () => offs.forEach((f) => f());
  }, [id, signedIn, tracked, qc, setRider]);

  // No socket (mock mode, or reconnecting): poll while the order is live.
  useEffect(() => {
    if (!live || socket === 'open') return;
    const t = setInterval(() => void qc.invalidateQueries({ queryKey: qk.order(id) }), 4000);
    return () => clearInterval(t);
  }, [live, socket, qc, id]);

  // Back from the payment page, or straight from checkout.
  const handled = useRef(false);
  useEffect(() => {
    if (handled.current || !o) return;
    const r = provider.readReturn(params);
    const placed = params.get('placed');
    if (!r && !placed) return;
    handled.current = true;
    if (placed || r?.ok) {
      clearBasket(o.outletId);
      toast(`Order sent to ${o.outletName}.`);
    } else toast('The payment didn’t go through, so the order wasn’t sent. Your basket is still there.');
    router.replace(`/orders/${id}`, { scroll: false });
  }, [o, params, provider, clearBasket, router, id]);

  const cancel = useMutation({
    mutationFn: () => call('cancelOrder', { params: { orderId: id }, idempotencyKey: newIdempotencyKey(), body: {} }),
    onSuccess: () => {
      setConfirmCancel(false);
      toast('Order cancelled.');
      void qc.invalidateQueries({ queryKey: qk.order(id) });
      void qc.invalidateQueries({ queryKey: qk.orders });
    },
    onError: (e) => {
      setConfirmCancel(false);
      void qc.invalidateQueries({ queryKey: qk.order(id) });
      toastError(e);
    },
  });

  if (!signedIn)
    return (
      <Empty
        title="Sign in to see this order"
        action={
          <button className="btn p" onClick={() => openOverlay({ type: 'signin', then: `/orders/${id}` })}>
            Sign in
          </button>
        }
      />
    );
  if (q.isLoading) return <Skeleton h={300} />;
  if (q.isError || !o)
    return (q.error as { status?: number } | null)?.status === 404 ? (
      <Empty
        title="Order not found"
        action={
          <Link className="btn p" href="/orders">
            Your orders
          </Link>
        }
      />
    ) : (
      <ErrorState detail="We couldn’t load this order." retry={() => void q.refetch()} />
    );

  const ctx = {
    status: o.status,
    type: o.type,
    kind: o.storefrontKind,
    tracked,
    riderAssigned: !!o.delivery?.rider,
    history: o.history,
    cancelReason: o.cancelReason,
  };
  const eta = minutesUntil(o.etaAt ?? o.promisedAt, now);
  const pickup = o.type === 'pickup';
  const actions = o.allowedActions ?? [];
  const firstName = o.delivery?.rider?.name.split(' ')[0];
  const riderPos = rider ?? (o.delivery?.riderLat != null && o.delivery.riderLng != null ? { lat: o.delivery.riderLat, lng: o.delivery.riderLng } : null);
  const itemCount = o.lines.reduce((n, l) => n + Number(l.qty), 0);

  return (
    <>
      <div className="row wr">
        <Link className="btn g0 s" href="/orders">
          <Icon name="lt" size="s" /> Orders
        </Link>
        <span className="sp" />
        <span className="mu sm">
          Placed {clockColombo(o.placedAt)} · {ago(o.placedAt, now)}
          {o.channel && o.channel !== 'web' ? ' · on the Geta app' : ''}
        </span>
      </div>
      <div className="sec">
        <h1>
          #{o.code} · {o.outletName}
        </h1>
        <div className="row wr">
          <span className={`pill ${o.status === 'delivered' || o.status === 'completed' ? 'ok' : live ? 'or live' : 'bd'}`} data-testid="order-status">
            <span className="dot" aria-hidden="true" />
            {statusText(ctx)}
          </span>
          <span className="mu sm" aria-live="polite">
            {o.status === 'delivered' && o.deliveredAt
              ? `Delivered ${clockColombo(o.deliveredAt)}`
              : o.status === 'completed' && o.completedAt
                ? `Collected ${clockColombo(o.completedAt)}`
                : live && eta !== null && o.status !== 'pending_payment'
                  ? pickup
                    ? `Ready in about ${eta} minutes`
                    : `Arriving in about ${eta} minutes`
                  : o.cancelReason
                    ? o.cancelReason
                    : ''}
          </span>
        </div>
      </div>

      {o.status === 'cancelled' || o.status === 'rejected' || o.status === 'failed' ? (
        <div className="card warnc" role="status">
          <b>
            {o.status === 'rejected'
              ? `${o.outletName} couldn’t take this order.`
              : o.status === 'failed'
                ? 'This order didn’t go through.'
                : 'This order was cancelled.'}
          </b>
          <div className="sm">
            {o.paymentMethod === 'card' && o.paymentState !== 'failed' ? 'Any card charge is returned to your card automatically.' : 'Nothing was charged.'}
          </div>
        </div>
      ) : o.status === 'pending_payment' ? (
        <div className="card warnc" role="status">
          <b>Waiting for your payment.</b>
          <div className="sm">The order goes to {o.outletName} as soon as the payment is confirmed.</div>
        </div>
      ) : (
        <div className="card">
          <Steps ctx={ctx} />
        </div>
      )}

      <div className="c2">
        <div className="sec">
          {o.type === 'delivery' && live ? (
            tracked ? (
              <section className="card" aria-labelledby="o-route" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <h3 id="o-route">{o.delivery?.rider ? 'On the way' : 'Route'}</h3>

                <OrderMap
                  store={o.delivery?.storeLat != null && o.delivery.storeLng != null ? { lat: o.delivery.storeLat, lng: o.delivery.storeLng } : null}
                  drop={o.delivery?.dropLat != null && o.delivery.dropLng != null ? { lat: o.delivery.dropLat, lng: o.delivery.dropLng } : null}
                  rider={o.delivery?.rider ? riderPos : null}
                />

                {o.type === 'delivery' && o.delivery?.rider && live ? (
                  <RiderCard rider={o.delivery.rider} />
                ) : (
                  <p className="mu sm" style={{ margin: 0 }}>
                    {o.delivery?.escalated
                      ? 'We’re still finding a rider for your order. Our team has been alerted and will assign one as soon as possible.'
                      : o.status === 'placed' || o.status === 'pending_payment'
                        ? 'Geta finds a rider once the store accepts your order.'
                        : o.delivery?.searchPending
                          ? 'Geta sends a rider shortly before your order is ready, so it reaches you fresh.'
                          : 'Geta is finding a rider for your order.'}
                  </p>
                )}
              </section>
            ) : (
              <section className="card" aria-labelledby="o-inhouse" data-testid="inhouse-delivery">
                <h3 id="o-inhouse">Delivered by {o.outletName}</h3>
                <p className="mu sm" style={{ margin: '0 0 12px' }}>
                  {o.outletName} sends one of its own riders, so there’s no live map for this order. Call the store if you need to check on it.
                </p>
                {o.outletPhone ? (
                  <a className="btn w" href={`tel:${o.outletPhone.replace(/\s/g, '')}`}>
                    <Icon name="phone" /> Call {o.outletName}
                  </a>
                ) : null}
              </section>
            )
          ) : null}

          {live && o.handoverCode && o.status !== 'pending_payment' ? (
            <section className="card accentc" aria-labelledby="o-code">
              <h3 id="o-code">{pickup ? 'Collection code' : 'Hand this to the rider'}</h3>
              <div className="big4" data-testid="handover-code" aria-label={`Code ${o.handoverCode.split('').join(' ')}`}>
                {o.handoverCode}
              </div>
              <p className="mu sm" style={{ margin: '12px 0 0' }}>
                {pickup
                  ? `Show this at the counter at ${o.outletName} to collect your order.`
                  : `Read these four digits out to ${firstName ?? 'your rider'} at the door. The order only closes once they enter it.`}
              </p>
            </section>
          ) : null}

          {actions.includes('cancel') ? (
            <section className="card">
              <h3>Changed your mind?</h3>
              <p className="mu sm" style={{ margin: '0 0 12px' }}>
                You can cancel until {o.outletName} accepts the order.
              </p>
              <button className="btn dn w" onClick={() => setConfirmCancel(true)} data-testid="cancel-order">
                Cancel order
              </button>
            </section>
          ) : null}

          {actions.includes('rate') && !o.rating ? (
            <section className="card accentc">
              <h3>How did it go?</h3>
              <p className="mu sm" style={{ margin: '0 0 12px' }}>
                Rate {o.outletName}
                {o.delivery?.rider ? ` and ${firstName}` : ''}. Ratings are what new customers see.
              </p>
              <button className="btn p w" onClick={() => openOverlay({ type: 'rate', orderId: o.id })}>
                <Icon name="star" /> Rate this order
              </button>
            </section>
          ) : null}

          {o.rating ? (
            <section className="card">
              <h3>Your rating</h3>
              <div className="tl">
                <Icon name="store" />
                <div style={{ flex: 1 }}>
                  <b>{o.outletName}</b>
                </div>
                <span className="pill or">{o.rating.storeStars} / 5</span>
              </div>
              {o.rating.riderStars ? (
                <div className="tl">
                  <Icon name="bike" />
                  <div style={{ flex: 1 }}>
                    <b>{o.delivery?.rider?.name ?? 'Your rider'}</b>
                  </div>
                  <span className="pill or">{o.rating.riderStars} / 5</span>
                </div>
              ) : null}
              {o.rating.storeComment ? (
                <p className="mu sm" style={{ margin: '10px 0 0' }}>
                  “{o.rating.storeComment}”
                </p>
              ) : null}
            </section>
          ) : null}
        </div>

        <div className="sec sticky">
          <section className="card" aria-labelledby="o-items">
            <h3 id="o-items">
              {itemCount} item{itemCount === 1 ? '' : 's'}
            </h3>
            {o.lines.map((l) => (
              <div key={l.id} className="li">
                <div style={{ flex: 1 }}>
                  <b>
                    {formatQty(l.qty)}× {l.name}
                  </b>
                  {l.variantLabel ? <span className="mu sm"> · {l.variantLabel}</span> : null}
                  {l.addons.length ? <div className="mu xs">{l.addons.map((a) => a.name).join(', ')}</div> : null}
                  {l.note ? <div className="mu xs">“{l.note}”</div> : null}
                  {l.status === 'unavailable' || l.status === 'removed' ? <div className="ferr">Not available, not charged</div> : null}
                </div>
                <span className="n">{formatLKR(l.lineTotalMinor)}</span>
              </div>
            ))}
            <OrderTotals o={o} />
          </section>
          <section className="card">
            <h3>{pickup ? 'Collect from' : 'Delivering to'}</h3>
            <div className="tl">
              <Icon name={pickup ? 'store' : 'pin'} />
              <div>
                <b>{pickup ? o.outletName : (o.deliveryAddress?.label ?? 'Your address')}</b>
                <small>
                  {pickup ? (o.pickupAddress ?? o.outletAddress ?? '') : [o.deliveryAddress?.area, o.deliveryAddress?.city].filter(Boolean).join(', ')}
                </small>
              </div>
            </div>
            {o.note ? (
              <p className="mu sm" style={{ margin: '8px 0 0' }}>
                Note: “{o.note}”
              </p>
            ) : null}
          </section>
        </div>
      </div>

      <Sheet
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title="Cancel this order?"
        footer={
          <div className="row" style={{ width: '100%' }}>
            <button className="btn" onClick={() => setConfirmCancel(false)}>
              Keep it
            </button>
            <span className="sp" />
            <button className="btn dn" disabled={cancel.isPending} onClick={() => cancel.mutate()} data-testid="confirm-cancel">
              {cancel.isPending ? 'Cancelling…' : 'Cancel order'}
            </button>
          </div>
        }
      >
        <p className="mu" style={{ margin: 0 }}>
          {o.outletName} hasn’t accepted it yet, so nothing is lost. {o.paymentMethod === 'card' ? 'Any card charge is returned automatically.' : ''}
        </p>
      </Sheet>
    </>
  );
}

function OrderTotals({ o }: { o: OrderDetail }) {
  const pickup = o.type === 'pickup';
  const deliveryWord = pickup
    ? 'Collection'
    : o.deliveryMode === 'geta'
      ? `Geta delivery${o.deliveryDistanceM ? ' · ' + formatKm(o.deliveryDistanceM) : ''}`
      : 'Store delivery';
  const paid = o.paymentMethod === 'cash' ? (pickup ? 'Cash at the counter' : 'Cash on delivery') : o.cardLast4 ? `Card ending ${o.cardLast4}` : 'Card';
  return (
    <>
      <div className="tot" style={{ marginTop: 14 }}>
        <div>
          <span className="g sp">Items</span>
          <span className="n">{formatLKR(o.subtotalMinor)}</span>
        </div>
        {o.discountMinor > 0n ? (
          <div>
            <span className="g sp">Offers</span>
            <span className="n ord">{formatLKR(o.discountMinor, { discount: true })}</span>
          </div>
        ) : null}
        <div>
          <span className="g sp">{deliveryWord}</span>
          <span className="n">{formatLKR(o.deliveryFeeMinor, { free: 'Free' })}</span>
        </div>
        <div>
          <span className="g sp">Service fee</span>
          <span className="n okc">None</span>
        </div>
        <div className="big2">
          <span className="sp">{o.paymentState === 'paid' ? 'Paid' : 'Total'}</span>
          <span className="n">{formatLKR(o.totalMinor)}</span>
        </div>
      </div>
      <div className="tl" style={{ marginTop: 10 }}>
        <Icon name={o.paymentMethod === 'cash' ? 'cash' : 'card'} />
        <div>
          <b>{paid}</b>
          <small>
            {o.paymentNote ?? (o.paymentMethod === 'cash' ? (pickup ? 'Pay at the counter' : 'Pay the rider at the door') : 'Charged when the store accepts')}
          </small>
        </div>
      </div>
    </>
  );
}
