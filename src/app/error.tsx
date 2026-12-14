'use client';
import { useEffect } from 'react';
import { reportError } from '@/components/shell/telemetry';

export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportError(error, error.digest), [error]);
  return (
    <div className="wrap">
      <div className="empty" style={{ marginTop: 40 }} role="alert">
        <b>Something went wrong</b>
        <span>We couldn’t show this page. Try again, and if it keeps happening, tell Geta support{error.digest ? ` (reference ${error.digest})` : ''}.</span>
        <button type="button" className="btn p" onClick={reset}>
          Try again
        </button>
      </div>
    </div>
  );
}
