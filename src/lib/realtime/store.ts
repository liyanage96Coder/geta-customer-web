/** Live-state store. Socket events land here (not in React state), so they never re-render whole screens. */
import { create } from 'zustand';

export type SocketStatus = 'idle' | 'connecting' | 'open' | 'reconnecting' | 'off';
export interface RiderPos {
  lat: number;
  lng: number;
  at: string;
  version: number;
}
interface LiveState {
  status: SocketStatus;
  lastMessageAt: number | null;
  everConnected: boolean;
  riders: Record<string, RiderPos>;
  setStatus: (s: SocketStatus) => void;
  touch: () => void;
  setRider: (orderId: string, p: RiderPos) => void;
}
export const useLive = create<LiveState>((set) => ({
  status: 'idle',
  lastMessageAt: null,
  everConnected: false,
  riders: {},
  setStatus: (status) => {
    // Exposed for tests and support ("is the live connection up?").
    if (typeof document !== 'undefined') document.documentElement.dataset.live = status;
    set((s) => ({ status, everConnected: s.everConnected || status === 'open' }));
  },
  touch: () => set({ lastMessageAt: Date.now() }),
  setRider: (orderId, p) =>
    set((s) => {
      const cur = s.riders[orderId];
      if (cur && cur.version >= p.version && cur.at >= p.at) return s;
      return { riders: { ...s.riders, [orderId]: p } };
    }),
}));
