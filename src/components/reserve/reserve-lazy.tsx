'use client';
/** The reserve tab's panel, loaded only when the tab opens. */
import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/states';

export const ReservePanelLazy = dynamic(() => import('./reserve-panel').then((m) => m.ReservePanel), { ssr: false, loading: () => <Skeleton h={320} /> });
