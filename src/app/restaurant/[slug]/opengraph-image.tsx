import { storeOgImage, ogSize } from '@/components/store/og';

export const size = ogSize;
export const contentType = 'image/png';
export const alt = 'Store on Geta';

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  return storeOgImage('restaurant', (await params).slug);
}
