import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'You’re offline', robots: { index: false } };

/** Shown by the service worker when there is no connection. Nothing personal is cached offline. */
export default function Offline() {
  return (
    <div className="wrap">
      <div className="empty" style={{ marginTop: 40 }}>
        <b>You’re offline</b>
        <span>Geta needs a connection to show stores, prices and your orders. Check your connection and try again.</span>
        <Link className="btn p" href="/">
          Try again
        </Link>
      </div>
    </div>
  );
}
