'use client';
/**
 * Book a table. Slots, free tables, any advance and the hold time come from
 * GET /outlets/{id}/availability; full slots are disabled. When the store asks for an advance it is
 * paid by card (saved card, or the provider's page) and is non-refundable, which the copy says
 * plainly before the customer commits.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Reservation } from '@/contract/schemas';
import { useConfig } from '@/components/providers/config';
import { Icon } from '@/components/ui/icon';
import { Sheet } from '@/components/ui/sheet';
import { Empty, ErrorState, Skeleton } from '@/components/ui/states';
import { toast, toastError } from '@/components/ui/toast';
import { call, newIdempotencyKey } from '@/lib/api/client';
import { useAuth } from '@/lib/auth-store';
import { useCards, useProfile, useReservations } from '@/lib/hooks';
import { formatLKR } from '@/lib/money';
import { paymentProvider } from '@/lib/payments/provider';
import { isApiError } from '@/lib/problems';
import { qk } from '@/lib/query-keys';
import { clockColombo, colomboDate, dayLabel, nextDays } from '@/lib/time';
import { useUI } from '@/lib/ui-store';
import { useNow } from '@/lib/use-client';
import { radioArrows } from '@/lib/radio-keys';

type AdvancePay = { method: 'card'; cardId: string } | { method: 'new-card' };

export function ReservePanel({ outletId, outletName }: { outletId: string; outletName: string }) {
  const now = new Date(useNow(60_000));
  const today = colomboDate(now);
  const [party, setParty] = useState(2);
  const [date, setDate] = useState(today);
  const [slotAt, setSlotAt] = useState<string | null>(null);
  const [tableId, setTableId] = useState<string>('any');
  const [notes, setNotes] = useState('');
  const [payChoice, setPay] = useState<AdvancePay | null>(null);
  const [done, setDone] = useState<Reservation | null>(null);
  const signedIn = useAuth((s) => s.signedIn);
  const openOverlay = useUI((s) => s.open);
  const qc = useQueryClient();
  const cfg = useConfig();
  const provider = useMemo(() => paymentProvider(cfg), [cfg]);
  const cards = useCards();
  const mine = useReservations();
  const profile = useProfile();
  const [guestName, setGuestName] = useState<string | null>(null);
  const [guestPhone, setGuestPhone] = useState<string | null>(null);
  const nameVal = guestName ?? profile.data?.fullName ?? '';
  const phoneVal = guestPhone ?? profile.data?.phone ?? '';
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const av = useQuery({
    queryKey: qk.availability(outletId, date, party),
    queryFn: () => call('availability', { params: { outletId }, query: { date, party } }),
    placeholderData: (prev) => prev,
  });
  const a = av.data;
  const slot = a?.slots.find((s) => s.startsAt === slotAt && s.available) ?? a?.slots.find((s) => s.available);
  const tables = slot?.tables ?? [];
  const table = tables.find((t) => t.id === tableId);
  const defCard = cards.data?.find((c) => c.isDefault) ?? cards.data?.[0];
  const pay: AdvancePay = payChoice ?? (defCard ? { method: 'card', cardId: defCard.id } : { method: 'new-card' });
  const days = nextDays(a?.days ?? 5, now);

  // Back from paying the advance on the provider's page.
  const handled = useRef(false);
  useEffect(() => {
    if (handled.current) return;
    const r = provider.readReturn(params);
    const id = params.get('booking');
    if (r?.kind !== 'payment' || !id) return;
    handled.current = true;
    void qc.invalidateQueries({ queryKey: qk.reservations });
    if (r.ok) {
      void call('reservations').then((list) => {
        const b = list.find((x) => x.id === id);
        if (b) setDone(b);
      });
    } else toast('The advance wasn’t paid, so the table wasn’t booked. Nothing was charged.');
    router.replace(`${pathname}?tab=reserve`, { scroll: false });
  }, [params, provider, qc, router, pathname]);

  const key = useRef(newIdempotencyKey());
  const book = useMutation({
    mutationFn: () =>
      call('book', {
        idempotencyKey: key.current,
        body: {
          outletId,
          partySize: party,
          startsAt: slot!.startsAt,
          ...(table ? { tableId: table.id } : {}),
          ...(notes.trim() ? { notes: notes.trim() } : {}),
          ...(nameVal.trim() ? { guestName: nameVal.trim() } : {}),
          ...(phoneVal.trim() ? { guestPhone: phoneVal.trim() } : {}),
          ...(a?.advance
            ? { payment: pay.method === 'card' ? { method: 'card' as const, savedCardId: pay.cardId } : { method: 'card' as const, saveCard: true } }
            : {}),
        },
      }),
    onSuccess: (r) => {
      key.current = newIdempotencyKey();
      void qc.invalidateQueries({ queryKey: qk.reservations });
      void qc.invalidateQueries({ queryKey: ['availability', outletId] });
      if (r.payment?.status === 'requires_action' && r.payment.redirectUrl) {
        provider.redirect(r.payment.redirectUrl);
        return;
      }
      setDone(r);
    },
    onError: (e) => {
      key.current = newIdempotencyKey();
      if (isApiError(e) && e.code === 'table_unavailable') void qc.invalidateQueries({ queryKey: ['availability', outletId] });
      toastError(e);
    },
  });

  const cancel = useMutation({
    mutationFn: (id: string) => call('cancelReservation', { params: { id }, idempotencyKey: newIdempotencyKey() }),
    onSuccess: () => {
      toast('Booking cancelled.');
      void qc.invalidateQueries({ queryKey: qk.reservations });
      void qc.invalidateQueries({ queryKey: ['availability', outletId] });
    },
    onError: (e) => toastError(e),
  });

  const here = (mine.data ?? []).filter((r) => r.outletId === outletId && r.status !== 'cancelled' && r.status !== 'completed' && r.status !== 'no_show');

  return (
    <div className="c2">
      <section className="card" aria-labelledby="rv-h">
        <h3 id="rv-h">
          <Icon name="table" /> Book a table at {outletName}
        </h3>
        <div className="f" style={{ marginBottom: 14 }}>
          <span id="rv-party">How many guests</span>
          <div className="chips" role="radiogroup" onKeyDown={radioArrows} aria-labelledby="rv-party">
            {(a?.partySizes ?? [1, 2, 3, 4, 5, 6, 8, 10]).map((n) => (
              <button key={n} type="button" role="radio" aria-checked={party === n} className={`chip ${party === n ? 'on' : ''}`} onClick={() => setParty(n)}>
                {n}
              </button>
            ))}
          </div>
        </div>
        <div className="f" style={{ marginBottom: 14 }}>
          <span id="rv-day">Day</span>
          <div className="chips" role="radiogroup" onKeyDown={radioArrows} aria-labelledby="rv-day">
            {days.map((d) => (
              <button key={d} type="button" role="radio" aria-checked={date === d} className={`chip ${date === d ? 'on' : ''}`} onClick={() => setDate(d)}>
                {dayLabel(d, now)}
              </button>
            ))}
          </div>
        </div>
        <div className="f">
          <span id="rv-time">Time</span>
          {av.isLoading ? (
            <Skeleton h={90} />
          ) : av.isError ? (
            <ErrorState detail="We couldn’t load free times." retry={() => void av.refetch()} />
          ) : a && a.slots.length ? (
            <div className="slots" role="radiogroup" onKeyDown={radioArrows} aria-labelledby="rv-time">
              {a.slots.map((s) => (
                <button
                  key={s.startsAt}
                  type="button"
                  role="radio"
                  className="slot"
                  aria-checked={slot?.startsAt === s.startsAt}
                  disabled={!s.available}
                  title={s.available ? `${s.tables.length} tables free` : 'Fully booked'}
                  aria-label={`${clockColombo(s.startsAt)}${s.available ? '' : ', fully booked'}`}
                  onClick={() => {
                    setSlotAt(s.startsAt);
                    setTableId('any');
                  }}
                >
                  {clockColombo(s.startsAt)}
                </button>
              ))}
            </div>
          ) : (
            <div className="hint">No times left on {dayLabel(date, now).toLowerCase()}. Try another day.</div>
          )}
        </div>
        {slot ? (
          <fieldset className="f" style={{ marginTop: 16, border: 0, padding: 0 }}>
            <legend style={{ marginBottom: 5 }}>Where you’d like to sit</legend>
            <div style={{ display: 'grid', gap: 8 }}>
              {tables.slice(0, 8).map((t) => (
                <label key={t.id} className={`opt ${tableId === t.id ? 'on' : ''}`}>
                  <input type="radio" name="tbl" checked={tableId === t.id} onChange={() => setTableId(t.id)} />
                  <span>
                    <b>
                      {t.label} · {t.seats} seats
                    </b>
                    <small>{t.floor}</small>
                  </span>
                </label>
              ))}
              <label className={`opt ${tableId === 'any' ? 'on' : ''}`}>
                <input type="radio" name="tbl" checked={tableId === 'any'} onChange={() => setTableId('any')} />
                <span>
                  <b>Any table</b>
                  <small>The restaurant picks the best one for {party}</small>
                </span>
              </label>
            </div>
          </fieldset>
        ) : null}
        <div style={{ marginTop: 14, display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
          <label className="f">
            Name for the booking
            <input className="in" value={nameVal} maxLength={120} autoComplete="name" onChange={(e) => setGuestName(e.target.value)} data-testid="rv-name" />
          </label>
          <label className="f">
            Contact number
            <input
              className="in"
              type="tel"
              inputMode="tel"
              value={phoneVal}
              maxLength={32}
              autoComplete="tel"
              onChange={(e) => setGuestPhone(e.target.value)}
              placeholder="077 123 4567"
              data-testid="rv-phone"
            />
          </label>
        </div>
        <label className="f" style={{ marginTop: 14 }}>
          Anything we should know
          <textarea className="in" value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} placeholder="Birthday, high chair, quiet corner…" />
        </label>

        {a?.advance && slot ? (
          <div className="card accentc" style={{ marginTop: 14 }} data-testid="advance">
            <b>
              {formatLKR(a.advance.amountMinor)} advance to book for {party}
            </b>
            <p className="sm" style={{ margin: '6px 0 10px' }}>
              {outletName} asks for an advance on bookings this size. It’s paid now and is <b>non-refundable</b>, even if you cancel.
            </p>
            {signedIn ? (
              <div style={{ display: 'grid', gap: 8 }} role="radiogroup" aria-label="Pay the advance with">
                {cards.data?.map((c) => (
                  <label key={c.id} className={`opt ${pay.method === 'card' && pay.cardId === c.id ? 'on' : ''}`}>
                    <input
                      type="radio"
                      name="advpay"
                      checked={pay.method === 'card' && pay.cardId === c.id}
                      onChange={() => setPay({ method: 'card', cardId: c.id })}
                    />
                    <span>
                      <b>
                        {c.brand} ending {c.last4}
                      </b>
                    </span>
                  </label>
                ))}
                <label className={`opt ${pay.method === 'new-card' ? 'on' : ''}`}>
                  <input type="radio" name="advpay" checked={pay.method === 'new-card'} onChange={() => setPay({ method: 'new-card' })} />
                  <span>
                    <b>Another card</b>
                    <small>On the payment provider’s secure page</small>
                  </span>
                </label>
              </div>
            ) : null}
          </div>
        ) : null}

        <button
          type="button"
          className="btn p big w"
          style={{ marginTop: 16 }}
          disabled={!slot || book.isPending || (signedIn && (!nameVal.trim() || !phoneVal.trim()))}
          data-testid="reserve"
          onClick={() => (signedIn ? book.mutate() : openOverlay({ type: 'signin', reason: 'book' }))}
        >
          <Icon name="table" />{' '}
          {slot
            ? `${a?.advance ? `Pay ${formatLKR(a.advance.amountMinor)} and reserve` : 'Reserve'} for ${party} · ${dayLabel(date, now)} ${clockColombo(slot.startsAt)}`
            : 'Pick a time'}
        </button>
        <p className="mu xs" style={{ margin: '10px 0 0' }}>
          {a?.advance ? 'The advance is non-refundable.' : 'Free to book, nothing to pay now.'} {outletName} confirms the booking and holds the table for{' '}
          {a?.holdMinutes ?? 15} minutes past your time.
        </p>
      </section>

      <section className="card" aria-labelledby="rv-mine">
        <h3 id="rv-mine">Your bookings here</h3>
        {!signedIn ? (
          <div className="empty">
            <b>Sign in to see your bookings</b>
          </div>
        ) : here.length ? (
          here.map((r) => (
            <div key={r.id} className="tl" data-testid="my-booking">
              <span className="av" aria-hidden="true">
                {r.partySize}
              </span>
              <div style={{ flex: 1 }}>
                <b>
                  {dayLabel(colomboDate(new Date(r.startsAt)), now)} · {clockColombo(r.startsAt)}
                </b>
                <small>
                  {r.partySize} guests · {r.tableLabel ?? 'Table on arrival'} · code {r.code} ·{' '}
                  {r.status === 'confirmed' ? 'Confirmed' : 'Waiting for the restaurant'}
                </small>
              </div>
              {r.canCancel !== false ? (
                <button className="btn s g0 dn" onClick={() => cancel.mutate(r.id)} disabled={cancel.isPending} aria-label={`Cancel booking ${r.code}`}>
                  Cancel
                </button>
              ) : null}
            </div>
          ))
        ) : (
          <Empty title="No bookings yet">Pick a time on the left.</Empty>
        )}
      </section>

      {done ? (
        <Sheet
          open
          onOpenChange={(o) => !o && setDone(null)}
          title="Table booked"
          footer={
            <button className="btn p blk" onClick={() => setDone(null)}>
              Done
            </button>
          }
        >
          <div className="big4" data-testid="booking-code">
            {done.code}
          </div>
          <p style={{ margin: 0 }}>
            <b>{done.outletName}</b> · {dayLabel(colomboDate(new Date(done.startsAt)), now)} at {clockColombo(done.startsAt)} · {done.partySize} guests ·{' '}
            {done.tableLabel ? `${done.tableLabel}${done.floor ? `, ${done.floor}` : ''}` : 'table on arrival'}
          </p>
          <p className="mu sm" style={{ margin: 0 }}>
            {done.status === 'confirmed' ? 'Confirmed.' : `${done.outletName} confirms in a moment; you’ll see it here and in Orders.`} Show this code when you
            arrive. The table is held for {done.holdMinutes ?? a?.holdMinutes ?? 15} minutes past your time.
            {done.advanceMinor ? ` You paid a ${formatLKR(done.advanceMinor)} advance, which is non-refundable.` : ''}
          </p>
        </Sheet>
      ) : null}
    </div>
  );
}
