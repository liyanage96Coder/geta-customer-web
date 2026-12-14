'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Sheet } from '@/components/ui/sheet';
import { toast, toastError } from '@/components/ui/toast';
import { call, newIdempotencyKey } from '@/lib/api/client';
import { useOrder } from '@/lib/hooks';
import { qk } from '@/lib/query-keys';
import { Stars, WORDS } from './rate-sheet';

export function RateRiderSheet({ orderId, onDone }: { orderId: string; onDone: () => void }) {
  const { data: order } = useOrder(orderId);
  const qc = useQueryClient();
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const key = useRef(newIdempotencyKey());
  const name = order?.delivery?.rider?.name ?? 'your rider';
  const m = useMutation({
    mutationFn: () =>
      call('rateRider', {
        params: { orderId },
        idempotencyKey: key.current,
        body: { stars, ...(comment.trim() ? { comment: comment.trim() } : {}) },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.order(orderId) });
      void qc.invalidateQueries({ queryKey: qk.orders });
      toast('Thanks for rating your rider.');
      onDone();
    },
    onError: (e) => toastError(e),
  });
  return (
    <Sheet
      open
      onOpenChange={(o) => !o && onDone()}
      title={`Rate ${name}`}
      footer={
        <button className="btn p blk" disabled={!stars || m.isPending} onClick={() => m.mutate()} data-testid="rate-rider-submit">
          {m.isPending ? 'Sending…' : 'Send rating'}
        </button>
      }
    >
      <p className="lb">How was {name}?</p>
      <Stars label="Rider rating" value={stars} onChange={setStars} />
      <p className="mu" aria-live="polite">
        {WORDS[stars]}
      </p>
      <label className="lb" htmlFor="rate-rider-comment" style={{ marginTop: 16, display: 'block' }}>
        Anything to add? (optional)
      </label>
      <textarea id="rate-rider-comment" className="in" rows={3} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} />
    </Sheet>
  );
}