import type { Metadata } from 'next';
import { serverGet } from '@/server/api';
import { discoveryPoint } from '@/server/discovery';
import { HomeLists } from '@/components/home/home-lists';
import { Greeting } from '@/components/home/greeting';

export const metadata: Metadata = {
  title: { absolute: 'Geta: groceries, food and table bookings near you' },
  alternates: { canonical: '/' },
};

export default async function Home() {
  const { point, located } = await discoveryPoint();
  const [outlets, offers] = await Promise.all([
    serverGet('outlets', { query: { lat: point.lat, lng: point.lng, limit: 60 }, revalidate: 30 }),
    serverGet('offers', { query: { lat: point.lat, lng: point.lng }, revalidate: 60 }),
  ]);
  return (
    <div className="wrap">
      <div className="sec">
        <Greeting />
        <p className="mu" style={{ margin: 0, maxWidth: '58ch' }}>
          Order from your market or your favourite kitchen, book a table, and watch it come to the door.{' '}
          {located ? `Delivering to ${point.label}.` : 'Set an address to see delivery times.'}
        </p>
      </div>
      <HomeLists outlets={outlets.items} offers={offers} located={located} area={located ? (point.area ?? point.label) : null} />
    </div>
  );
}
