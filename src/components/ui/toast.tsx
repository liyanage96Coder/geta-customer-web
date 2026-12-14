'use client';
/** Toasts. Error toasts carry the backend correlation id as a copyable reference. */
import { create } from 'zustand';
import { isApiError, problemMessage } from '@/lib/problems';

interface T {
  id: number;
  text: string;
  tone: 'info' | 'bad';
  reference?: string | undefined;
}
interface S {
  items: T[];
  push: (t: Omit<T, 'id'>) => void;
  drop: (id: number) => void;
}
let n = 0;
export const useToasts = create<S>((set) => ({
  items: [],
  push: (t) => {
    const id = ++n;
    set((s) => ({ items: [...s.items.slice(-2), { ...t, id }] }));
    setTimeout(() => set((s) => ({ items: s.items.filter((x) => x.id !== id) })), t.tone === 'bad' ? 7000 : 3200);
  },
  drop: (id) => set((s) => ({ items: s.items.filter((x) => x.id !== id) })),
}));

export const toast = (text: string) => useToasts.getState().push({ text, tone: 'info' });
export const toastError = (e: unknown, fallback?: string) => {
  if (isApiError(e)) useToasts.getState().push({ text: problemMessage(e), tone: 'bad', reference: e.requestId });
  else useToasts.getState().push({ text: fallback ?? problemMessage(null), tone: 'bad' });
};

export function Toaster() {
  const items = useToasts((s) => s.items);
  const drop = useToasts((s) => s.drop);
  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`toast ${t.tone === 'bad' ? 'bad' : ''}`}>
          <span className="sp">{t.text}</span>
          {t.reference ? (
            <button type="button" onClick={() => void navigator.clipboard?.writeText(t.reference!)} aria-label={`Copy reference ${t.reference}`}>
              Ref {t.reference.slice(0, 8)}
            </button>
          ) : null}
          <button type="button" onClick={() => drop(t.id)} aria-label="Dismiss">
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
