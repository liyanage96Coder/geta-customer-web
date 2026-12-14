import { beforeEach, describe, expect, it } from 'vitest';
import { basketCount, lineKey, MAX_QTY, toQuoteLines, useBaskets } from '@/lib/basket/store';
import { parseLocCookie } from '@/lib/location';
import { useLive } from '@/lib/realtime/store';
import { useUI } from '@/lib/ui-store';
import { qk } from '@/lib/query-keys';
import { itemPath, storePath } from '@/lib/paths';

const meta = { outletId: 'o1', outletName: 'Cafe Shaze', slug: 'cafe-shaze', kind: 'restaurant' as const };
const line = (over: Partial<Parameters<ReturnType<typeof useBaskets.getState>['add']>[1]> = {}) => ({
  variantId: 'v1',
  itemId: 'i1',
  name: 'Lamprais',
  variantLabel: null,
  qty: 1,
  addonIds: [],
  addonNames: [],
  note: '',
  ...over,
});

describe('device basket', () => {
  beforeEach(() => useBaskets.setState({ baskets: {}, activeOutletId: null }));

  it('merges identical lines and caps quantity', () => {
    const { add } = useBaskets.getState();
    add(meta, line());
    add(meta, line({ qty: 2 }));
    add(meta, line({ note: 'no onion' }));
    const b = useBaskets.getState().baskets.o1!;
    expect(b.lines).toHaveLength(2);
    expect(b.lines[0]!.qty).toBe(3);
    add(meta, line({ qty: 200 }));
    expect(useBaskets.getState().baskets.o1!.lines[0]!.qty).toBe(MAX_QTY);
    expect(useBaskets.getState().activeOutletId).toBe('o1');
  });

  it('treats add-on order as the same line', () => {
    expect(lineKey({ variantId: 'v', addonIds: ['b', 'a'], note: ' x ' })).toBe(lineKey({ variantId: 'v', addonIds: ['a', 'b'], note: 'x' }));
  });

  it('removes the basket when its last line goes', () => {
    const s = useBaskets.getState();
    s.add(meta, line());
    const key = useBaskets.getState().baskets.o1!.lines[0]!.key;
    useBaskets.getState().setQty('o1', key, 5);
    expect(basketCount(useBaskets.getState().baskets)).toBe(5);
    useBaskets.getState().setQty('o1', key, 0);
    expect(useBaskets.getState().baskets.o1).toBeUndefined();
    s.add(meta, line());
    useBaskets.getState().remove('o1', useBaskets.getState().baskets.o1!.lines[0]!.key);
    expect(useBaskets.getState().baskets.o1).toBeUndefined();
    useBaskets.getState().setQty('nope', 'k', 1);
    useBaskets.getState().remove('nope', 'k');
  });

  it('clears, replaces (reorder) and builds the quote body with no prices', () => {
    useBaskets.getState().replace({ ...meta, lines: [{ ...line({ qty: 2, addonIds: ['a1'], note: ' extra hot ' }), key: 'k' }] });
    const b = useBaskets.getState().baskets.o1!;
    expect(toQuoteLines(b)).toEqual([{ variantId: 'v1', qty: '2', addonIds: ['a1'], note: 'extra hot' }]);
    expect(JSON.stringify(toQuoteLines(b))).not.toMatch(/Minor|price/i);
    useBaskets.getState().setActive('o1');
    useBaskets.getState().clear('o1');
    expect(useBaskets.getState()).toMatchObject({ baskets: {}, activeOutletId: null });
  });
});

describe('location cookie', () => {
  it('parses the coarse point', () => {
    expect(parseLocCookie(encodeURIComponent('6.902,79.861,Home'))).toEqual({ lat: 6.902, lng: 79.861, label: 'Home' });
    expect(parseLocCookie('6.9,79.8')).toEqual({ lat: 6.9, lng: 79.8, label: 'Your address' });
    expect(parseLocCookie('x,y')).toBeNull();
    expect(parseLocCookie(undefined)).toBeNull();
  });
});

describe('live store', () => {
  it('keeps the newest rider position only', () => {
    const { setRider, setStatus, touch } = useLive.getState();
    setStatus('open');
    expect(useLive.getState().everConnected).toBe(true);
    setRider('o', { lat: 1, lng: 1, at: '2025-01-01T00:00:02Z', version: 2 });
    setRider('o', { lat: 9, lng: 9, at: '2025-01-01T00:00:01Z', version: 1 });
    expect(useLive.getState().riders.o!.lat).toBe(1);
    setRider('o', { lat: 3, lng: 3, at: '2025-01-01T00:00:03Z', version: 3 });
    expect(useLive.getState().riders.o!.lat).toBe(3);
    touch();
    expect(useLive.getState().lastMessageAt).not.toBeNull();
  });
});

describe('ui store, keys and paths', () => {
  it('one overlay at a time; the drawer closes overlays', () => {
    const ui = useUI.getState();
    ui.open({ type: 'signin' } as never);
    ui.openDrawer('o1');
    expect(useUI.getState()).toMatchObject({ overlay: null, drawer: true, drawerOutletId: 'o1' });
    useUI.getState().closeDrawer();
    useUI.getState().open({ type: 'address' } as never);
    useUI.getState().close();
    expect(useUI.getState()).toMatchObject({ overlay: null, drawer: false });
  });
  it('builds keys and paths', () => {
    expect(qk.outlets()).toEqual(['outlets', null, null]);
    expect(qk.availability('o', '2025-01-01', 2)).toEqual(['availability', 'o', '2025-01-01', 2]);
    expect([qk.order('1'), qk.outlet('s'), qk.menu('m'), qk.search('q'), qk.quote('o', 'k')]).toHaveLength(5);
    expect(storePath('market', 'keells')).toBe('/market/keells');
    expect(itemPath('restaurant', 'cafe', 'a b')).toBe('/restaurant/cafe?item=a%20b');
  });
});
