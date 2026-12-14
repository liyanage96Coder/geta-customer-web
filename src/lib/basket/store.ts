/**
 * Baskets live on this device (decision of record: device-only baskets, see DECISIONS.md).
 * One basket per store. The basket holds *intent* only (variant, quantity, add-ons, note) and
 * display labels; every figure the customer sees comes from POST /customer/quotes.
 * The same shape serves guests and signed-in customers, so there is no merge on sign-in.
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface BasketLine {
  key: string;
  variantId: string;
  itemId: string;
  name: string;
  variantLabel: string | null;
  qty: number;
  addonIds: string[];
  addonNames: string[];
  note: string;
}
export interface Basket {
  outletId: string;
  outletName: string;
  slug: string;
  kind: 'market' | 'restaurant';
  lines: BasketLine[];
  updatedAt: number;
}
interface BasketState {
  baskets: Record<string, Basket>;
  activeOutletId: string | null;
  add: (b: Omit<Basket, 'lines' | 'updatedAt'>, line: Omit<BasketLine, 'key'>) => void;
  setQty: (outletId: string, key: string, qty: number) => void;
  remove: (outletId: string, key: string) => void;
  clear: (outletId: string) => void;
  replace: (b: Omit<Basket, 'updatedAt'>) => void;
  setActive: (outletId: string | null) => void;
}

export const lineKey = (l: Pick<BasketLine, 'variantId' | 'addonIds' | 'note'>) => JSON.stringify([l.variantId, [...l.addonIds].sort(), l.note.trim()]);
export const MAX_QTY = 99;

export const useBaskets = create<BasketState>()(
  persist(
    (set) => ({
      baskets: {},
      activeOutletId: null,
      add: (meta, line) =>
        set((s) => {
          const cur = s.baskets[meta.outletId] ?? { ...meta, lines: [], updatedAt: 0 };
          const key = lineKey(line);
          const existing = cur.lines.find((l) => l.key === key);
          const lines = existing
            ? cur.lines.map((l) => (l.key === key ? { ...l, qty: Math.min(MAX_QTY, l.qty + line.qty) } : l))
            : [...cur.lines, { ...line, key }];
          return { baskets: { ...s.baskets, [meta.outletId]: { ...cur, ...meta, lines, updatedAt: Date.now() } }, activeOutletId: meta.outletId };
        }),
      setQty: (outletId, key, qty) =>
        set((s) => {
          const cur = s.baskets[outletId];
          if (!cur) return s;
          const lines = qty <= 0 ? cur.lines.filter((l) => l.key !== key) : cur.lines.map((l) => (l.key === key ? { ...l, qty: Math.min(MAX_QTY, qty) } : l));
          const baskets = { ...s.baskets };
          if (lines.length) baskets[outletId] = { ...cur, lines, updatedAt: Date.now() };
          else delete baskets[outletId];
          return { baskets };
        }),
      remove: (outletId, key) =>
        set((s) => {
          const cur = s.baskets[outletId];
          if (!cur) return s;
          const lines = cur.lines.filter((l) => l.key !== key);
          const baskets = { ...s.baskets };
          if (lines.length) baskets[outletId] = { ...cur, lines, updatedAt: Date.now() };
          else delete baskets[outletId];
          return { baskets };
        }),
      clear: (outletId) =>
        set((s) => {
          const baskets = { ...s.baskets };
          delete baskets[outletId];
          return { baskets, activeOutletId: s.activeOutletId === outletId ? null : s.activeOutletId };
        }),
      replace: (b) => set((s) => ({ baskets: { ...s.baskets, [b.outletId]: { ...b, updatedAt: Date.now() } }, activeOutletId: b.outletId })),
      setActive: (outletId) => set({ activeOutletId: outletId }),
    }),
    { name: 'geta.baskets.v1', storage: createJSONStorage(() => localStorage), version: 1, skipHydration: true },
  ),
);

/** Item count across baskets: a count of things, not money. */
export const basketCount = (b: Record<string, Basket>) => Object.values(b).reduce((n, x) => n + x.lines.reduce((m, l) => m + l.qty, 0), 0);

/** The quote request body for a basket. */
export const toQuoteLines = (b: Basket) =>
  b.lines.map((l) => ({
    variantId: l.variantId,
    qty: String(l.qty),
    ...(l.addonIds.length ? { addonIds: l.addonIds } : {}),
    ...(l.note.trim() ? { note: l.note.trim() } : {}),
  }));
