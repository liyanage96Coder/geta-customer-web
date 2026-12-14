'use client';
/** Reports Web Vitals and uncaught browser errors to /api/telemetry (no user data). */
import { useReportWebVitals } from 'next/web-vitals';
import { useEffect } from 'react';

const send = (body: unknown) => {
  const data = JSON.stringify(body);
  if (navigator.sendBeacon?.(`/api/telemetry`, new Blob([data], { type: 'application/json' }))) return;
  void fetch('/api/telemetry', { method: 'POST', body: data, keepalive: true, headers: { 'content-type': 'application/json' } }).catch(() => undefined);
};

export function reportError(e: unknown, digest?: string) {
  const err = e instanceof Error ? e : new Error(String(e));
  send({ type: 'error', message: err.message.slice(0, 500), stack: err.stack?.slice(0, 4000), path: location.pathname, ...(digest ? { digest } : {}) });
}

export function Telemetry() {
  useReportWebVitals((m) => send({ type: 'vital', name: m.name, value: m.value, rating: m.rating, path: location.pathname }));
  useEffect(() => {
    const onError = (e: ErrorEvent) => reportError(e.error ?? e.message);
    const onRejection = (e: PromiseRejectionEvent) => reportError(e.reason);
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);
  return null;
}
