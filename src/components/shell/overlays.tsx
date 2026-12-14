'use client';
/**
 * Renders whichever app-level overlay is open, so every screen shares one sign-in, address, item,
 * basket and rating flow. Each sheet is its own chunk, loaded the first time it opens, so pages
 * don't pay for sheets they never show (Lighthouse JS budget).
 */
import dynamic from 'next/dynamic';
import { installFocusTracking } from '@/lib/focus-return';
import { useMenu } from '@/lib/hooks';
import { useUI } from '@/lib/ui-store';

const SignInSheet = dynamic(() => import('@/components/auth/sign-in-sheet').then((m) => m.SignInSheet), { ssr: false });
const PickAddressSheet = dynamic(() => import('@/components/address/address-sheets').then((m) => m.PickAddressSheet), { ssr: false });
const NewAddressSheet = dynamic(() => import('@/components/address/address-sheets').then((m) => m.NewAddressSheet), { ssr: false });
const BasketDrawer = dynamic(() => import('@/components/basket/basket-drawer').then((m) => m.BasketDrawer), { ssr: false });
const ItemSheet = dynamic(() => import('@/components/store/item-sheet').then((m) => m.ItemSheet), { ssr: false });
const RateSheet = dynamic(() => import('@/components/order/rate-sheet').then((m) => m.RateSheet), { ssr: false });
const RateRiderSheet = dynamic(() => import('@/components/order/rate-rider-sheet').then((m) => m.RateRiderSheet), { ssr: false });

installFocusTracking();

function ItemOverlay({ outletId, itemId, onDone }: { outletId: string; itemId: string; onDone: () => void }) {
  const { data } = useMenu(outletId);
  if (!data) return null;
  const item = data.categories.flatMap((c) => c.items).find((i) => i.id === itemId);
  if (!item) return null;
  return <ItemSheet outlet={data.outlet} item={item} onDone={onDone} />;
}

export function Overlays() {
  const overlay = useUI((s) => s.overlay);
  const drawer = useUI((s) => s.drawer);
  const close = useUI((s) => s.close);
  return (
    <>
      {overlay?.type === 'signin' ? <SignInSheet then={overlay.then} onDone={close} /> : null}
      {overlay?.type === 'address' ? <PickAddressSheet onDone={close} /> : null}
      {overlay?.type === 'address-new' ? <NewAddressSheet onDone={close} /> : null}
      {overlay?.type === 'item' ? <ItemOverlay outletId={overlay.outletId} itemId={overlay.itemId} onDone={close} /> : null}
      {overlay?.type === 'rate-rider' ? <RateRiderSheet orderId={overlay.orderId} onDone={close} /> : null}
      {overlay?.type === 'rate' ? <RateSheet orderId={overlay.orderId} onDone={close} /> : null}
      {drawer ? <BasketDrawer /> : null}
    </>
  );
}
