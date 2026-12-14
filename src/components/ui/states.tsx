import type { ReactNode } from 'react';

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="card">
      <div className="empty">
        <b>{title}</b>
        {children ? <span>{children}</span> : null}
        {action ? (
          <div className="row wr" style={{ justifyContent: 'center', marginTop: 6 }}>
            {action}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function Skeleton({ h = 18, w = '100%', r }: { h?: number; w?: number | string; r?: number }) {
  return <div className="skel" style={{ height: h, width: w, ...(r ? { borderRadius: r } : {}) }} aria-hidden="true" />;
}

export function SkeletonCards({ n = 6, h = 190 }: { n?: number; h?: number }) {
  return (
    <div className="grid" aria-busy="true" aria-label="Loading">
      {Array.from({ length: n }, (_, i) => (
        <Skeleton key={i} h={h} r={16} />
      ))}
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  detail,
  reference,
  retry,
}: {
  title?: string;
  detail?: string;
  reference?: string | undefined;
  retry?: () => void;
}) {
  return (
    <div className="card" role="alert">
      <div className="empty">
        <b>{title}</b>
        <span>{detail ?? 'Please try again in a moment.'}</span>
        {reference ? <span className="xs mono">Reference {reference}</span> : null}
        {retry ? (
          <button type="button" className="btn p" onClick={retry}>
            Try again
          </button>
        ) : null}
      </div>
    </div>
  );
}
