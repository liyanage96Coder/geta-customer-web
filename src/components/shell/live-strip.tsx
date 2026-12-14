'use client';
/**
 * The dark bar under the header whenever the customer has an active order, on every page and
 * from any device (it is driven by GET /customer/orders?status=active plus the per-customer
 * queue). If the socket is down it says so, with the age of the last update.
 */
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useNow } from '@/lib/use-client';
import { OrderStatusEvent } from '@/contract/schemas';
import { Icon } from '@/components/ui/icon';
import { useActiveOrders } from '@/lib/hooks';
import { isLive, progressOf, statusText } from '@/lib/order-status';
import { qk } from '@/lib/query-keys';
import { realtime } from '@/lib/realtime/socket';
import { useLive } from '@/lib/realtime/store';
import { minutesUntil } from '@/lib/time';

export function LiveStrip() {
  const active = useActiveOrders();
  const qc = useQueryClient();
  const status = useLive((s) => s.status);
  const last = useLive((s) => s.lastMessageAt);
  const ever = useLive((s) => s.everConnected);
  const now = useNow(30_000);
  const o = active.data?.items[0];

  // The backend's real per-order topic: keeps the strip live even before the per-customer queue exists.
  const ids = (active.data?.items ?? []).map((x) => x.id).join(',');
  useEffect(() => {
    if (!ids) return;
    const offs = ids.split(',').map((id) =>
      realtime.subscribe(`/queue/orders/${id}`, (raw) => {
        if (!OrderStatusEvent.safeParse(raw).success) return;
        void qc.invalidateQueries({ queryKey: qk.orders });
        void qc.invalidateQueries({ queryKey: qk.order(id) });
      }),
    );
    return () => offs.forEach((f) => f());
  }, [ids, qc]);

  if (!o || !isLive(o.status)) return null;
  const eta = minutesUntil(o.promisedAt, new Date(now));
  const words = statusText({ status: o.status, type: o.type, kind: o.storefrontKind, tracked: o.deliveryMode === 'geta' });
  const reconnecting = status === 'reconnecting' && ever;
  const age = last ? Math.max(0, Math.round((now - last) / 60000)) : null;
  return (
    <Link className="strip live" href={`/orders/${o.id}`} data-testid="live-strip" aria-live="polite">
      <Icon name={o.status === 'out_for_delivery' ? 'bike' : 'pkg'} />
      <span>
        <b>
          #{o.code} {words.toLowerCase()}
        </b>{' '}
        · {o.outletName}
      </span>
      <span className="tr" aria-hidden="true">
        <i style={{ width: `${Math.round(progressOf({ status: o.status, type: o.type }) * 100)}%` }} />
      </span>
      <span className="sp" />
      {reconnecting ? (
        <span className="n" role="status">
          Reconnecting…{age !== null ? ` · updated ${age < 1 ? 'just now' : `${age} min ago`}` : ''}
        </span>
      ) : (
        <span className="n">{eta !== null ? `~${eta} min` : ''}</span>
      )}
      <Icon name="rt" size="s" />
    </Link>
  );
}
