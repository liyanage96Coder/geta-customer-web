import type { Metadata } from 'next';
import { Suspense } from 'react';
import { OrderView } from '@/components/order/order-view';
import { Skeleton } from '@/components/ui/states';

export const metadata: Metadata = { title: 'Your order', robots: { index: false } };

export default async function Order({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div className="wrap">
      <Suspense fallback={<Skeleton h={300} />}>
        <OrderView id={id} />
      </Suspense>
    </div>
  );
}
