import type { Metadata } from 'next';
import { StorePage, storeMetadata } from '@/components/store/store-page';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return storeMetadata('restaurant', (await params).slug);
}

export default async function Page({ params }: Props) {
  return <StorePage kind="restaurant" slug={(await params).slug} />;
}
