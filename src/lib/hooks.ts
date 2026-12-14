'use client';
import { useQuery } from '@tanstack/react-query';
import { call } from '@/lib/api/client';
import { qk } from '@/lib/query-keys';
import { useAuth } from '@/lib/auth-store';
import { versions } from '@/components/providers/sync';

const useSignedIn = () => useAuth((s) => s.signedIn);

export function useProfile() {
  const on = useSignedIn();
  return useQuery({ queryKey: qk.profile, queryFn: () => call('profile'), enabled: on });
}
export function useAddresses() {
  const on = useSignedIn();
  return useQuery({ queryKey: qk.addresses, queryFn: () => call('addresses'), enabled: on });
}
export function useCards() {
  const on = useSignedIn();
  return useQuery({ queryKey: qk.cards, queryFn: () => call('cards'), enabled: on });
}
export function useActiveOrders() {
  const on = useSignedIn();
  return useQuery({
    queryKey: qk.activeOrders,
    queryFn: async () => {
      const p = await call('orders', { query: { status: 'active', limit: 10 } });
      p.items.forEach((o) => versions.note('order', o.id, o.version));
      return p;
    },
    enabled: on,
  });
}
export function useAllOrders() {
  const on = useSignedIn();
  // No status filter: the whole history, failed and cancelled included.
  return useQuery({ queryKey: qk.allOrders, queryFn: () => call('orders', { query: { limit: 50 } }), enabled: on });
}
export function useOrder(id: string) {
  const on = useSignedIn();
  return useQuery({
    queryKey: qk.order(id),
    queryFn: async () => {
      const o = await call('order', { params: { orderId: id } });
      versions.note('order', o.id, o.version);
      return o;
    },
    enabled: on,
  });
}
export function useReservations() {
  const on = useSignedIn();
  return useQuery({ queryKey: qk.reservations, queryFn: () => call('reservations'), enabled: on });
}
export function useSummary() {
  const on = useSignedIn();
  return useQuery({ queryKey: qk.summary, queryFn: () => call('summary'), enabled: on });
}
export function useSessions() {
  const on = useSignedIn();
  return useQuery({ queryKey: qk.sessions, queryFn: () => call('sessions'), enabled: on });
}
export function useMenu(outletId: string | null | undefined) {
  return useQuery({
    queryKey: qk.menu(outletId ?? ''),
    queryFn: () => call('menu', { params: { outletId: outletId! } }),
    enabled: !!outletId,
    staleTime: 60_000,
  });
}
