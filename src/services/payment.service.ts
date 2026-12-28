import { useAuthStore } from '@/store/useAuthStore';
import api from '@/lib/axios';

export type Pack = {
  id: string;
  name: string;
  credits: number;
  price: number;
  description: string;
  features: string[];
  featured?: boolean;
};

export type Receipt = {
  requestId: string;
  pack: string;
  decision: 'approve' | 'decline';
  price: number;
  currency: 'COP';
  creditsAdded: number;
  songsRemaining: number;
};

export const formatCOP = (amount: number) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(amount);

export const paymentService = {
  packages: async () => (await api.get<{ packs: Pack[] }>('/payment/packages')).data.packs,
  checkout: async (requestId: string, pack: string, decision: Receipt['decision']) =>
    (await api.post<Receipt>('/payment/checkout', { requestId, pack, decision })).data,
  receipt: async (requestId: string) =>
    (await api.get<Receipt>('/payment/receipt/' + encodeURIComponent(requestId))).data
};

type Attempt = { id: string; done: boolean };
const key = (pack: string) => 'sonora.checkout.' + (useAuthStore.getState().user?.id ?? 'guest') + '.' + pack;

export function readAttempt(pack: string): Attempt | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(key(pack)) ?? 'null') as Attempt | null;
    return value && typeof value.id === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(value.id) &&
      typeof value.done === 'boolean' ? value : null;
  } catch { return null; }
}

export function saveAttempt(pack: string, attempt: Attempt | null) {
  try {
    if (attempt) sessionStorage.setItem(key(pack), JSON.stringify(attempt));
    else sessionStorage.removeItem(key(pack));
  } catch { /* The in-memory attempt remains available during this view. */ }
}

export function startNewSelection(pack: string) {
  if (readAttempt(pack)?.done) saveAttempt(pack, null);
}
