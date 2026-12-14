'use client';
/** My table bookings: details, change the time or table, cancel. Allowed until 2 hours before the booking. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import type { Reservation } from '@/contract/schemas';
import { Sheet } from '@/components/ui/sheet';
import { Empty, ErrorState, Skeleton } from '@/components/ui/states';
import { toast, toastError } from '@/components/ui/toast';
import { call, newIdempotencyKey } from '@/lib/api/client';
import { useReservations } from '@/lib/hooks';
import { formatLKR } from '@/lib/money';
import { qk } from '@/lib/query-keys';
import { radioArrows } from '@/lib/radio-keys';
import { clockColombo, colomboDate, dayLabel } from '@/lib/time';
import { useNow } from '@/lib/use-client';

const ACTIVE = ['requested', 'confirmed', 'seated'];
const STATUS: Record<string, string> = {
  requested: 'Waiting for the restaurant',
  confirmed: 'Confirmed',
  seated: 'Seated',
  completed: 'Completed',
};
const same = (a: string, b: string | null) => b !== null && new Date(a).getTime() === new Date(b).getTime();
const hasAdvance = (r: Reservation) => Number(r.advanceMinor ?? 0) > 0;

export function BookingsSheet({ onClose }: { onClose: () => void }) {
  const list = useReservations();
  const now = new Date(useNow(60_000));
  const [editing, setEditing] = useState<Reservation | null>(null);
  const [cancelling, setCancelling] = useState<Reservation | null>(null);
  const all = (list.data ?? []).filter((r) => r.status !== 'cancelled' && r.status !== 'no_show');
  const upcoming = all.filter((r) => ACTIVE.includes(r.status));
  const past = all.filter((r) => !ACTIVE.includes(r.status));
  const back = () => {
    setEditing(null);
    setCancelling(null);
  };

  return (
    <Sheet
      open
      onOpenChange={(o) => !o && onClose()}
      title={editing ? 'Change booking' : cancelling ? 'Cancel booking' : 'Your table bookings'}
      footer={
        !editing && !cancelling ? (
          <button className="btn p blk" onClick={onClose}>
            Close
          </button>
        ) : undefined
      }
    >
      {editing ? (
        <EditBooking r={editing} onBack={back} />
      ) : cancelling ? (
        <CancelBooking r={cancelling} onBack={back} />
      ) : list.isLoading ? (
        <Skeleton h={160} />
      ) : list.isError ? (
        <ErrorState detail="We couldn’t load your bookings." retry={() => void list.refetch()} />
      ) : !all.length ? (
        <Empty title="No bookings yet">Book a table from any restaurant page.</Empty>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {[...upcoming, ...past].map((r) => (
            <section key={r.id} className="card" data-testid="booking-detail">
              <div className="row wr">
                <b>{r.outletName}</b>
                <span className="sp" />
                <span className={`pill ${r.status === 'confirmed' ? 'ok' : 'bd'}`}>{STATUS[r.status] ?? r.status}</span>
              </div>
              <p style={{ margin: '8px 0 0' }}>
                {dayLabel(colomboDate(new Date(r.startsAt)), now)} · {clockColombo(r.startsAt)} · {r.partySize} guests
              </p>
              <p className="mu sm" style={{ margin: '4px 0 0' }}>
                {r.tableLabel ? `${r.tableLabel}${r.floor ? `, ${r.floor}` : ''}` : 'Table on arrival'} · code {r.code}
              </p>
              {r.notes ? (
                <p className="mu sm" style={{ margin: '4px 0 0' }}>
                  Note: {r.notes}
                </p>
              ) : null}
              {hasAdvance(r) ? (
                <p className="mu sm" style={{ margin: '4px 0 0' }}>
                  Advance paid: {formatLKR(r.advanceMinor!)} (non-refundable)
                </p>
              ) : null}
              {ACTIVE.includes(r.status) ? (
                r.canEdit !== false && r.canCancel !== false ? (
                  <div className="row wr" style={{ marginTop: 12 }}>
                    <button className="btn s" onClick={() => setEditing(r)} data-testid="booking-edit">
                      Edit
                    </button>
                    <button className="btn s g0 dn" onClick={() => setCancelling(r)} data-testid="booking-cancel">
                      Cancel booking
                    </button>
                  </div>
                ) : (
                  <p className="mu xs" style={{ margin: '12px 0 0' }}>
                    Changes and cancellations close 2 hours before the booking.
                  </p>
                )
              ) : null}
            </section>
          ))}
        </div>
      )}
    </Sheet>
  );
}

function EditBooking({ r, onBack }: { r: Reservation; onBack: () => void }) {
  const now = new Date(useNow(60_000));
  const qc = useQueryClient();
  const date = colomboDate(new Date(r.startsAt)); 
  const [slotAt, setSlotAt] = useState<string | null>(r.startsAt);
  const [tableId, setTableId] = useState('');
  const key = useRef(newIdempotencyKey());

  const av = useQuery({
    queryKey: ['availability', r.outletId, date, r.partySize, 'edit', r.id],
    queryFn: () => call('availability', { params: { outletId: r.outletId }, query: { date, party: r.partySize, exclude: r.id } }),
    placeholderData: (prev) => prev,
  });
  const a = av.data;
  const slot = a?.slots.find((s) => s.available && same(s.startsAt, slotAt)) ?? null;

  const save = useMutation({
    mutationFn: () =>
      call('rescheduleReservation', {
        params: { id: r.id },
        idempotencyKey: key.current,
        body: { startsAt: slot!.startsAt, ...(tableId ? { tableId } : {}) },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.reservations });
      void qc.invalidateQueries({ queryKey: ['availability', r.outletId] });
      toast('Booking updated.');
      onBack();
    },
    onError: (e) => {
      key.current = newIdempotencyKey();
      void qc.invalidateQueries({ queryKey: ['availability', r.outletId] });
      toastError(e);
    },
  });

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <p className="mu sm" style={{ margin: 0 }}>
        {r.outletName} · {r.partySize} guests · {dayLabel(date, now)}. Currently {clockColombo(r.startsAt)}
        {r.tableLabel ? `, ${r.tableLabel}` : ''}. Pick a new time on the same day.
      </p>
      <div className="f">
        <span id="eb-time">Time</span>
        {av.isLoading ? (
          <Skeleton h={80} />
        ) : av.isError ? (
          <ErrorState detail="We couldn’t load free times." retry={() => void av.refetch()} />
        ) : a && a.slots.length ? (
          <div className="slots" role="radiogroup" onKeyDown={radioArrows} aria-labelledby="eb-time">
            {a.slots.map((s) => (
              <button key={s.startsAt} type="button" role="radio" className="slot" aria-checked={same(s.startsAt, slotAt)} disabled={!s.available} onClick={() => { setSlotAt(s.startsAt); setTableId(''); }}>
                {clockColombo(s.startsAt)}
              </button>
            ))}
          </div>
        ) : (
          <div className="hint">No times left on {dayLabel(date, now).toLowerCase()}.</div>
        )}
      </div>
      {slot ? (
        <fieldset className="f" style={{ border: 0, padding: 0 }}>
          <legend style={{ marginBottom: 5 }}>Table (only free ones are shown)</legend>
          <div style={{ display: 'grid', gap: 8 }}>
            <label className={`opt ${tableId === '' ? 'on' : ''}`}>
              <input type="radio" name="ebt" checked={tableId === ''} onChange={() => setTableId('')} />
              <span>
                <b>Keep my table, or any free one</b>
                <small>We keep {r.tableLabel ?? 'your table'} if it’s free at the new time</small>
              </span>
            </label>
            {slot.tables.slice(0, 8).map((t) => (
              <label key={t.id} className={`opt ${tableId === t.id ? 'on' : ''}`}>
                <input type="radio" name="ebt" checked={tableId === t.id} onChange={() => setTableId(t.id)} />
                <span>
                  <b>
                    {t.label} · {t.seats} seats
                  </b>
                  <small>{t.floor}</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}
      <div className="row wr">
        <button className="btn" onClick={onBack}>
          Back
        </button>
        <span className="sp" />
        <button className="btn p" disabled={!slot || save.isPending} onClick={() => save.mutate()} data-testid="booking-save">
          {save.isPending ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </div>
  );
}

function CancelBooking({ r, onBack }: { r: Reservation; onBack: () => void }) {
  const qc = useQueryClient();
  const now = new Date(useNow(60_000));
  const cancel = useMutation({
    mutationFn: () => call('cancelReservation', { params: { id: r.id }, idempotencyKey: newIdempotencyKey() }),
    onSuccess: () => {
      toast('Booking cancelled.');
      void qc.invalidateQueries({ queryKey: qk.reservations });
      void qc.invalidateQueries({ queryKey: ['availability', r.outletId] });
      onBack();
    },
    onError: (e) => toastError(e),
  });
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <p style={{ margin: 0 }}>
        <b>{r.outletName}</b> · {dayLabel(colomboDate(new Date(r.startsAt)), now)} at {clockColombo(r.startsAt)} · {r.partySize} guests · code {r.code}
      </p>
      <div className="card accentc" data-testid="cancel-no-refund">
        <b>Payments are non-refundable</b>
        <p className="sm" style={{ margin: '6px 0 0' }}>
          {hasAdvance(r)
            ? `The ${formatLKR(r.advanceMinor!)} advance you paid will not be refunded if you cancel.`
            : 'Any advance paid for a booking is non-refundable if you cancel.'}
        </p>
      </div>
      <div className="row wr">
        <button className="btn" onClick={onBack}>
          Keep booking
        </button>
        <span className="sp" />
        <button className="btn p dn" disabled={cancel.isPending} onClick={() => cancel.mutate()} data-testid="booking-cancel-confirm">
          {cancel.isPending ? 'Cancelling…' : 'Yes, cancel booking'}
        </button>
      </div>
    </div>
  );
}