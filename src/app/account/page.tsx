import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AccountView } from '@/components/account/account-view';

export const metadata: Metadata = { title: 'Account', robots: { index: false, follow: false } };

export default function AccountPage() {
  return (
    <div className="wrap">
      <Suspense>
        <AccountView />
      </Suspense>
    </div>
  );
}
