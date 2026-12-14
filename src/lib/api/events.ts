/** Tiny app-wide event bus for auth state (signed out by refresh failure or session.revoked). */
type Ev = { 'signed-out': { reason: 'expired' | 'revoked' | 'logout' }; 'signed-in': { userId: string } };
type L<K extends keyof Ev> = (p: Ev[K]) => void;
const ls: { [K in keyof Ev]?: Set<L<K>> } = {};
export const authEvents = {
  on<K extends keyof Ev>(k: K, f: L<K>) {
    ((ls[k] ??= new Set() as never) as Set<L<K>>).add(f);
    return () => (ls[k] as Set<L<K>> | undefined)?.delete(f);
  },
  emit<K extends keyof Ev>(k: K, p: Ev[K]) {
    (ls[k] as Set<L<K>> | undefined)?.forEach((f) => f(p));
  },
};
