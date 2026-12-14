import type { Metadata } from 'next';
import { NotFoundStore } from '@/components/ui/not-found-store';

export const metadata: Metadata = { title: 'No store at that address', robots: { index: false } };

export default function NotFound() {
  return <NotFoundStore />;
}
