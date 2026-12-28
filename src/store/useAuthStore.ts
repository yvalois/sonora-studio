import { create } from 'zustand';
import api from '@/lib/axios';

export type AuthUser = { id: string; name: string; email: string };
type AccountState = {
  songCount: number | null;
  updateSongCount: (count: number) => void;
  user: AuthUser | null;
  ready: boolean;
  hydrate: () => Promise<void>;
  complete: (user: AuthUser) => void;
  demo: () => Promise<void>;
  logout: () => Promise<void>;
};

export function localDestination(fallback = '/generator'): string {
  const next = new URLSearchParams(window.location.search).get('next');
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes(String.fromCharCode(92)) || Array.from(next).some(c => c.charCodeAt(0) < 32)) return fallback;
  try {
    const url = new URL(next, window.location.origin);
    if (url.origin !== window.location.origin || url.pathname.startsWith('/auth/')) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}

let hydration: Promise<void> | null = null;
export const useAuthStore = create<AccountState>((set, get) => ({
  songCount: null,
  updateSongCount: (songCount) => set({ songCount }),
  user: null,
  ready: false,
  hydrate: () => {
    if (get().ready) return Promise.resolve();
    if (!hydration) {
      hydration = api.get('/auth/session').then(({ data }) => {
        set({ user: data.user ?? null, ready: true, songCount: null });
      }).catch(() => {
        set({ user: null, ready: true, songCount: null });
      }).finally(() => { hydration = null; });
    }
    return hydration;
  },
  complete: (user) => {
    set({ user, ready: true, songCount: null });
    window.location.replace(localDestination());
  },
  demo: async () => {
    const { data } = await api.post('/auth/demo', {});
    get().complete(data.user);
  },
  logout: async () => {
    await api.post('/auth/logout', {});
    set({ user: null, ready: true, songCount: null });
    window.location.replace('/');
  }
}));
