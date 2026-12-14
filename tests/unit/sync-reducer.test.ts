import { describe, expect, it } from 'vitest';
import { planSyncEvent, VersionBook } from '@/lib/sync/reducer';
import { qk } from '@/lib/query-keys';
import type { SyncEvent } from '@/contract/schemas';

const ev = (
  topic: SyncEvent['topic'],
  entity: SyncEvent['data']['entity'],
  id: string,
  version: number,
  extra: Partial<SyncEvent['data']> = {},
): SyncEvent => ({
  topic,
  data: { entity, id, version, channel: 'ios', ...extra },
});

describe('planSyncEvent', () => {
  it('invalidates the order and lists on update', () => {
    const p = planSyncEvent(ev('order.updated', 'order', 'o1', 2), new VersionBook(), 's1');
    expect(p.apply).toBe(true);
    expect(p.invalidate).toContainEqual(qk.order('o1'));
    expect(p.invalidate).toContainEqual(qk.orders);
  });
  it('drops stale and duplicate events', () => {
    const book = new VersionBook();
    expect(planSyncEvent(ev('order.updated', 'order', 'o1', 3), book, null).apply).toBe(true);
    expect(planSyncEvent(ev('order.updated', 'order', 'o1', 3), book, null).apply).toBe(false);
    expect(planSyncEvent(ev('order.updated', 'order', 'o1', 2), book, null).apply).toBe(false);
    expect(planSyncEvent(ev('order.updated', 'order', 'o1', 4), book, null).apply).toBe(true);
  });
  it('respects versions noted from REST', () => {
    const book = new VersionBook();
    book.note('order', 'o1', 5);
    expect(planSyncEvent(ev('order.updated', 'order', 'o1', 5), book, null).apply).toBe(false);
  });
  it('reports orders placed on another device', () => {
    const p = planSyncEvent(ev('order.created', 'order', 'o9', 1, { outletId: 'out1' }), new VersionBook(), null);
    expect(p.orderCreated).toEqual({ orderId: 'o9', outletId: 'out1', channel: 'ios' });
  });
  it('signs out only when this session is revoked', () => {
    expect(planSyncEvent(ev('session.revoked', 'session', 's1', 1, { sessionId: 's1' }), new VersionBook(), 's1').signOut).toBe(true);
    expect(planSyncEvent(ev('session.revoked', 'session', 's2', 1, { sessionId: 's2' }), new VersionBook(), 's1').signOut).toBe(false);
  });
  it('address changes refresh discovery and quotes', () => {
    const p = planSyncEvent(ev('address.updated', 'address', 'a1', 1), new VersionBook(), null);
    expect(p.invalidate).toContainEqual(['outlets']);
    expect(p.invalidate).toContainEqual(['quote']);
  });
});
