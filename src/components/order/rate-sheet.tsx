'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Sheet } from '@/components/ui/sheet';
import { Star } from '@/components/ui/icon';
import { toast, toastError } from '@/components/ui/toast';
import { call, newIdempotencyKey } from '@/lib/api/client';
import { useOrder } from '@/lib/hooks';
import { qk } from '@/lib/query-keys';
import { radioArrows } from '@/lib/radio-keys';

export const WORDS = ['', 'Poor', 'Not great', 'Okay', 'Good', 'Excellent'];

export function Stars({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div role="radiogroup" onKeyDown={radioArrows} aria-label={label} className="stars">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          className={n <= value ? 'on' : ''}
          onClick={() => onChange(n)}
        >
          <Star />
        </button>
      ))}
    </div>
  );
}

/** Rate an order once: store stars, plus rider stars for Geta deliveries. There is no tip. */
export function RateSheet({ orderId, onDone }: { orderId: string; onDone: () => void }) {
  const { data: order } = useOrder(orderId);
  const qc = useQueryClient();
  const [store, setStore] = useState(0);
  const [rider, setRider] = useState(0);
  const [comment, setComment] = useState('');
  const key = useRef(newIdempotencyKey());
  const hasRider = order?.deliveryMode === 'geta' && !!order.delivery?.rider;
  const m = useMutation({
    mutationFn: () =>
      call('rateOrder', {
        params: { orderId },
        idempotencyKey: key.current,
        body: { storeStars: store, ...(hasRider && rider ? { riderStars: rider } : {}), ...(comment.trim() ? { storeComment: comment.trim() } : {}) },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.order(orderId) });
      void qc.invalidateQueries({ queryKey: qk.orders });
      toast('Thanks for rating.');
      onDone();
    },
    onError: (e) => toastError(e),
  });
  return (
    <Sheet
      open
      onOpenChange={(o) => !o && onDone()}
      title={order ? `Rate ${order.outletName}` : 'Rate your order'}
      footer={
        <button className="btn p blk" disabled={!store || m.isPending} onClick={() => m.mutate()} data-testid="rate-submit">
          {m.isPending ? 'Sending…' : 'Send rating'}
        </button>
      }
    >
      <p className="lb">How was the store?</p>
      <Stars label="Store rating" value={store} onChange={setStore} />
      <p className="mu" aria-live="polite">
        {WORDS[store]}
      </p>
      {hasRider ? (
        <>
          <p className="lb" style={{ marginTop: 16 }}>
            How was {order?.delivery?.rider?.name ?? 'your rider'}?
          </p>
          <Stars label="Rider rating" value={rider} onChange={setRider} />
          <p className="mu" aria-live="polite">
            {WORDS[rider]}
          </p>
        </>
      ) : null}
      <label className="lb" htmlFor="rate-comment" style={{ marginTop: 16, display: 'block' }}>
        Anything to add? (optional)
      </label>
      <textarea id="rate-comment" className="in" rows={3} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} />
    </Sheet>
  );
}
