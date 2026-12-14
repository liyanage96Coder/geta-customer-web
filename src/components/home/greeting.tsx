'use client';
import { useAuth } from '@/lib/auth-store';
import { useProfile } from '@/lib/hooks';
import { useHydrated } from '@/lib/use-client';
import { greeting } from '@/lib/time';

/** Personal greeting once we know who is signed in; the neutral headline otherwise (and on the server). */
export function Greeting() {
  const hydrated = useHydrated();
  const signedIn = useAuth((s) => s.signedIn);
  const profile = useProfile();
  const first = profile.data?.fullName?.split(' ')[0];
  if (!hydrated || !signedIn || !first) return <h1>Groceries and restaurants near you.</h1>;
  return (
    <h1>
      {greeting()}, {first}.
    </h1>
  );
}
