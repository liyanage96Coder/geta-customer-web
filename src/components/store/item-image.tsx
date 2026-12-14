/* eslint-disable @next/next/no-img-element -- API image URLs come from the backend's object store; sized by CSS boxes, so no layout shift. */
/** An API image, or a neutral placeholder when there is none. Never an emoji. */
export function ItemImage({ src, alt, eager }: { src: string | null | undefined; alt: string; eager?: boolean }) {
  if (!src) return <span aria-hidden="true" style={{ display: 'block', width: '100%', height: '100%', background: 'var(--panel)' }} />;
  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      {...(eager ? { fetchPriority: 'high' as const } : {})}
      width={400}
      height={240}
    />
  );
}
