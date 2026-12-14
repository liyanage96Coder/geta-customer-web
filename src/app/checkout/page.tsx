import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CheckoutView } from '@/components/checkout/checkout-view';
import { Skeleton } from '@/components/ui/states';

export const metadata: Metadata = { title: 'Checkout', robots: { index: false } };

export default function Checkout() {
  return (
    <div className="wrap">
      <Suspense fallback={<Skeleton h={320} />}>
        <CheckoutView />
      </Suspense>
    </div>
  );
}
