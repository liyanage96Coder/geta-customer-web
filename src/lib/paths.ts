export type Kind = 'market' | 'restaurant';
export const storePath = (kind: Kind, slug: string) => `/${kind}/${slug}`;
export const itemPath = (kind: Kind, slug: string, itemId: string) => `/${kind}/${slug}?item=${encodeURIComponent(itemId)}`;
