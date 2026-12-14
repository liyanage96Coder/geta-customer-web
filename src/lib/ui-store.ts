/** Which overlay is open. Sheets and the drawer are app-level, so any screen can open them. */
import { create } from 'zustand';

export type Overlay =
  | { type: 'signin'; reason?: string; then?: string | undefined }
  | { type: 'address' }
  | { type: 'address-new' }
  | { type: 'item'; outletId: string; itemId: string }
  | { type: 'rate'; orderId: string }
  | { type: 'rate-rider'; orderId: string }
  | null;

interface UI {
  overlay: Overlay;
  drawer: boolean;
  drawerOutletId: string | null;
  open: (o: Overlay) => void;
  close: () => void;
  openDrawer: (outletId?: string | null) => void;
  closeDrawer: () => void;
}
export const useUI = create<UI>((set) => ({
  overlay: null,
  drawer: false,
  drawerOutletId: null,
  open: (overlay) => set({ overlay, drawer: false }),
  close: () => set({ overlay: null }),
  openDrawer: (drawerOutletId = null) => set({ drawer: true, overlay: null, ...(drawerOutletId ? { drawerOutletId } : {}) }),
  closeDrawer: () => set({ drawer: false }),
}));
