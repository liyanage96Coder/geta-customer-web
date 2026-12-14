import { create } from 'zustand';

interface AuthState {
  signedIn: boolean;
  sessionId: string | null;
  set: (p: Partial<Pick<AuthState, 'signedIn' | 'sessionId'>>) => void;
}
export const useAuth = create<AuthState>((set) => ({ signedIn: false, sessionId: null, set: (p) => set(p) }));
