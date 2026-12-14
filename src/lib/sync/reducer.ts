/**
 * Web ↔ mobile sync, as a pure function. A per-customer event says *what* changed (entity, id,
 * version); this decides which caches to invalidate, drops anything older than what we hold,
 * and flags session revocation. The provider (src/components/providers/sync.tsx) applies the plan.
 */
import type { SyncEvent } from '@/contract/schemas';
import { qk } from '@/lib/query-keys';

export type QueryKey = readonly unknown[];
export interface SyncPlan {
  apply: boolean;
  invalidate: QueryKey[];
  signOut: boolean;
  /** An order placed on another device: show the strip, clear that store's local basket. */
  orderCreated?: { orderId: string; outletId?: string | undefined; channel: string };
}

export class VersionBook {
  private v = new Map<string, number>();
  key(entity: string, id: string) {
    return `${entity}:${id}`;
  }
  seen(entity: string, id: string) {
    return this.v.get(this.key(entity, id));
  }
  /** Record a version we already hold (e.g. from a REST response). */
  note(entity: string, id: string, version: number | undefined) {
    if (version === undefined) return;
    const k = this.key(entity, id);
    if ((this.v.get(k) ?? -1) < version) this.v.set(k, version);
  }
  clear() {
    this.v.clear();
  }
}

export function planSyncEvent(e: SyncEvent, book: VersionBook, mySessionId: string | null): SyncPlan {
  const { entity, id, version } = e.data;
  const held = book.seen(entity, id);
  if (held !== undefined && version <= held && e.topic !== 'session.revoked') return { apply: false, invalidate: [], signOut: false };
  book.note(entity, id, version);
  switch (e.topic) {
    case 'order.created':
      return {
        apply: true,
        invalidate: [qk.orders, qk.summary],
        signOut: false,
        orderCreated: { orderId: id, outletId: e.data.outletId, channel: e.data.channel },
      };
    case 'order.updated':
      return { apply: true, invalidate: [qk.orders, qk.order(id), qk.summary], signOut: false };
    case 'reservation.created':
    case 'reservation.updated':
      return { apply: true, invalidate: [qk.reservations, qk.summary, ['availability']], signOut: false };
    case 'address.updated':
      return { apply: true, invalidate: [qk.addresses, ['outlets'], ['quote']], signOut: false };
    case 'card.updated':
      return { apply: true, invalidate: [qk.cards], signOut: false };
    case 'profile.updated':
      return { apply: true, invalidate: [qk.profile], signOut: false };
    case 'session.revoked': {
      const mine = !!mySessionId && (e.data.sessionId ?? id) === mySessionId;
      return { apply: true, invalidate: [qk.sessions], signOut: mine };
    }
  }
}

/** What to refetch on reconnect, tab focus or app resume: never assume every event arrived. */
export const resyncKeys: QueryKey[] = [qk.orders, qk.reservations, qk.profile, qk.addresses, qk.cards];
