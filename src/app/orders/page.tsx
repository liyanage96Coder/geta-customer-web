import type { Metadata } from 'next';
import { OrdersList } from '@/components/order/orders-list';

export const metadata: Metadata = { title: 'Orders', robots: { index: false } };

export default function Orders() {
  return (
    <div className="wrap">
      <OrdersList />
    </div>
  );
}
