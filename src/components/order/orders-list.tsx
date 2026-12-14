'use client';
import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import type { OrderSummary, Reservation } from '@/contract/schemas';
import { Icon } from '@/components/ui/icon';
import { Empty, ErrorState, Skeleton } from '@/components/ui/states';
import { toast, toastError } from '@/components/ui/toast';
import { call } from '@/lib/api/client';
import { useAuth } from '@/lib/auth-store';
import { lineKey, useBaskets } from '@/lib/basket/store';
import { useActiveOrders, useAllOrders, useOrder, useReservations } from '@/lib/hooks';
import { formatLKR } from '@/lib/money';
import { minutesUntil, ago, clockColombo, dayLabel, colomboDate, TZ } from '@/lib/time';
import { statusText } from '@/lib/order-status';
import { useUI } from '@/lib/ui-store';
import { useNow } from '@/lib/use-client';
import { Steps } from './steps';
import { RiderCard } from './rider-card';

const channelTag = (c: OrderSummary['channel']) => (c === 'ios' || c === 'android' ? 'Placed on the Geta app' : c === 'web' ? 'Placed on the web' : null);
const monthKey = (iso: string) => colomboDate(new Date(iso)).slice(0, 7); // "2026-12"
const monthName = (key: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: TZ, month: 'long', year: 'numeric' }).format(new Date(`${key}-01T12:00:00+05:30`));
/** A cancelled or refused order was never spend, so it is listed but not totalled. */
const countsAsSpend = (s: string) => s !== 'cancelled' && s !== 'rejected' && s !== 'failed';

export function OrdersList() {
  const signedIn = useAuth((s) => s.signedIn);
  const openOverlay = useUI((s) => s.open);
  const active = useActiveOrders();
  const past = useAllOrders();
  const res = useReservations();
  const now = new Date(useNow(30_000));

  if (!signedIn)
    return (
      <Empty
        title="Sign in to see your orders"
        action={
          <button className="btn p" onClick={() => openOverlay({ type: 'signin', then: '/orders' })}>
            Sign up or sign in
          </button>
        }
      >
        Your orders, bookings and addresses live in your Geta account.
      </Empty>
    );

  const bookings = (res.data ?? []).filter((r) => r.status !== 'cancelled' && r.status !== 'completed' && r.status !== 'no_show');
  const pastItems = past.data?.items ?? [];
  const liveIds = new Set((active.data?.items ?? []).map((o) => o.id));
  const historyItems = pastItems.filter((o) => !liveIds.has(o.id));
  const thisMonth = colomboDate(now).slice(0, 7);
  const byMonth = historyItems.reduce<Record<string, OrderSummary[]>>((acc, o) => {
    (acc[monthKey(o.placedAt)] ??= []).push(o);
    return acc;
  }, {});
  const monthKeys = Object.keys(byMonth).sort().reverse();
  const current = byMonth[thisMonth] ?? [];
  const spentThisMonth = current.filter((o) => countsAsSpend(o.status)).reduce((t, o) => t + o.totalMinor, 0n);

  return (
    <>
      <h1>Orders</h1>
      {active.data?.items.length ? (
        <section className="sec" aria-labelledby="h-now">
          <h2 id="h-now">Happening now</h2>
          {active.data.items.map((o) => (
            <TrackCard key={o.id} o={o} now={now} />
          ))}
        </section>
      ) : null}
      {bookings.length ? (
        <section className="sec" aria-labelledby="h-book">
          <h2 id="h-book">Table bookings</h2>
          <div className="card">
            {bookings.map((r) => (
              <BookingRow key={r.id} r={r} now={now} />
            ))}
          </div>
        </section>
      ) : null}
      <section className="sec" aria-labelledby="h-past">
        <h2 id="h-past">Past orders</h2>
        {past.isLoading ? (
          <Skeleton h={180} />
        ) : past.isError ? (
          <ErrorState detail="We couldn’t load your orders." retry={() => void past.refetch()} />
        ) : historyItems.length ? (
          <>
            <div className="card" data-testid="month-summary">
              <div className="tot">
                <div>
                  <span className="g sp">{monthName(thisMonth)}</span>
                  <span className="n">
                    {current.length} order{current.length === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="big2">
                  <span className="sp">Spent this month</span>
                  <span className="n">{formatLKR(spentThisMonth)}</span>
                </div>
              </div>
              <p className="mu xs" style={{ margin: '8px 0 0' }}>
                Cancelled and refused orders are listed below but not counted as spend.
              </p>
            </div>
            {monthKeys.map((k) => (
              <section key={k} className="sec" aria-labelledby={`m-${k}`}>
                <h3 id={`m-${k}`} className="mu sm" style={{ margin: 0 }}>
                  {k === thisMonth ? 'This month' : monthName(k)}
                </h3>
                <div className="card">
                  {byMonth[k]!.map((o) => (
                    <PastRow key={o.id} o={o} now={now} />
                  ))}
                </div>
              </section>
            ))}
          </>
        ) : (
          <Empty
            title="No orders yet"
            action={
              <Link className="btn p" href="/">
                Start shopping
              </Link>
            }
          >
            Your first order from a market or restaurant shows up here.
          </Empty>
        )}
      </section>
    </>
  );
}

function TrackCard({ o, now }: { o: OrderSummary; now: Date }) {
  const eta = minutesUntil(o.promisedAt, now);
  const tag = channelTag(o.channel);
  const detail = useOrder(o.id).data;
  const rider = o.type === 'delivery' ? detail?.delivery?.rider : null;
  return (
    <div className="card pad0" data-testid="active-order">
      <div style={{ padding: '16px 18px' }} className="row wr">
        <div style={{ flex: '1 1 180px' }}>
          <b>
            #{o.code} · {o.outletName}
          </b>
          <div className="mu sm">
            {statusText({ status: o.status, type: o.type, kind: o.storefrontKind, tracked: o.deliveryMode === 'geta' })} ·{' '}
            {o.type === 'pickup' ? 'Collection' : 'Delivery'}
            {tag ? ` · ${tag}` : ''}
          </div>
        </div>
        <div className="row">
          {eta !== null && o.status !== 'pending_payment' ? (
            <span className="pill or live">
              <span className="dot" aria-hidden="true" />~{eta} min
            </span>
          ) : null}
          <Link className="btn s p" href={`/orders/${o.id}`}>
            Track
          </Link>
        </div>
      </div>
      {rider ? (
        <div style={{ padding: '0 18px 8px' }}>
          <RiderCard rider={rider} />
        </div>
      ) : null}
      <div style={{ padding: '4px 18px 18px' }}>
        <Steps ctx={{ status: o.status, type: o.type, kind: o.storefrontKind }} compact />
      </div>
    </div>
  );
}

function BookingRow({ r, now }: { r: Reservation; now: Date }) {
  const date = colomboDate(new Date(r.startsAt));
  return (
    <div className="tl" data-testid="booking-row">
      <span className="av" aria-hidden="true">
        {clockColombo(r.startsAt).split(':')[0]}
      </span>
      <div style={{ flex: 1 }}>
        <b>{r.outletName}</b>
        <small>
          {dayLabel(date, now)} · {clockColombo(r.startsAt)} · {r.partySize} guests · {r.tableLabel ?? 'Table on arrival'}
        </small>
      </div>
      <span className={`pill ${r.status === 'confirmed' ? 'ok' : 'wa'}`}>
        {r.status === 'confirmed' ? 'Confirmed' : 'Waiting for the restaurant'} · {r.code}
      </span>
      {r.outletSlug ? (
        <Link className="btn s g0" href={`/restaurant/${r.outletSlug}?tab=reserve`} aria-label={`Booking at ${r.outletName}`}>
          <Icon name="rt" size="s" />
        </Link>
      ) : null}
    </div>
  );
}

function PastRow({ o, now }: { o: OrderSummary; now: Date }) {
  const openOverlay = useUI((s) => s.open);
  const openDrawer = useUI((s) => s.openDrawer);
  const replace = useBaskets((s) => s.replace);
  const reorder = useMutation({
    mutationFn: async () => {
      const [r, outlet] = await Promise.all([call('reorder', { params: { orderId: o.id } }), call('outlet', { params: { slugOrId: o.outletId } })]);
      return { r, outlet };
    },
    onSuccess: ({ r, outlet }) => {
      if (!r.lines.length) {
        toast('None of those items are available right now.');
        return;
      }
      replace({
        outletId: outlet.id,
        outletName: outlet.name,
        slug: outlet.slug,
        kind: outlet.storefrontKind,
        lines: r.lines.map((l) => {
          const line = {
            variantId: l.variantId,
            itemId: l.itemId,
            name: l.name,
            variantLabel: l.variantLabel,
            qty: Math.max(1, Math.round(Number(l.qty))),
            addonIds: l.addonIds,
            addonNames: l.addonNames,
            note: l.note ?? '',
          };
          return { ...line, key: lineKey(line) };
        }),
      });
      if (r.dropped.length)
        toast(
          `${r.dropped.map((d) => d.name).join(', ')} ${r.dropped.length === 1 ? 'isn’t' : 'aren’t'} available, so we left ${r.dropped.length === 1 ? 'it' : 'them'} out.`,
        );
      else if (r.pricesChanged) toast('Some prices have changed since your last order.');
      openDrawer(outlet.id);
    },
    onError: (e) => toastError(e),
  });
  const tag = channelTag(o.channel);
  const done = o.status === 'delivered' || o.status === 'completed';
  return (
    <div className="tl" data-testid="past-order">
      <div style={{ flex: 1 }}>
        <b>
          #{o.code} · {o.outletName}
        </b>
        <small>
          {ago(o.placedAt, now)}
          {o.itemCount ? ` · ${o.itemCount} item${o.itemCount === 1 ? '' : 's'}` : ''} · {formatLKR(o.totalMinor)}
          {tag ? ` · ${tag}` : ''}
        </small>
      </div>
      {done ? (
        o.rated ? (
          <span className="pill ok">
            <Icon name="star" size="s" /> Rated {o.ratingStars ?? ''}
          </span>
        ) : (
          <button className="btn s p" onClick={() => openOverlay({ type: 'rate', orderId: o.id })}>
           <Icon name="store" size="s" /> Rate shop
          </button>
        )
      ) : (
        // Cancelled, declined by the store, or a delivery that didn't complete.
        <span className="pill bd" data-testid="order-outcome">
          {statusText({ status: o.status, type: o.type })}
        </span>
      )}
      {done && o.deliveryMode === 'geta' && !o.riderRated ? (
        <button className="btn s" onClick={() => openOverlay({ type: 'rate-rider', orderId: o.id })} data-testid="rate-rider">
          <Icon name="bike" size="s" /> Rate rider
        </button>
      ) : null}
      <button className="btn s" onClick={() => reorder.mutate()} disabled={reorder.isPending}>
        Reorder
      </button>
      <Link className="btn s g0" href={`/orders/${o.id}`} aria-label={`Order ${o.code} details`}>
        <Icon name="rt" size="s" />
      </Link>
    </div>
  );
}
