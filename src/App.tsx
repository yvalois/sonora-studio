import { useEffect } from 'react';
import { Toaster } from 'react-hot-toast';
import { AppRouter } from './routes';
import { useAuthStore } from './store/useAuthStore';
import { useMusicStore } from './store/useMusicStore';
import api from './lib/axios';
import './App.css';

// Bind requests to the profile the tab actually shows, even after another tab signs in.
api.interceptors.request.use(config => {
  const user = useAuthStore.getState().user;
  if (user) config.headers.set('X-Studio-Account', user.id);
  return config;
});
api.interceptors.response.use(result => result, error => {
  if (error.response?.status === 401 && !error.config?.url?.startsWith('/auth/') && useAuthStore.getState().user) {
    useAuthStore.setState({ user: null, songCount: null });
    window.location.reload();
  }
  return Promise.reject(error);
});

useAuthStore.subscribe((state, previous) => {
  if (state.user?.id !== previous.user?.id) useMusicStore.getState().resetMusic();
});

export default function App() {
  const ready = useAuthStore(s => s.ready);
  useEffect(() => {
    void useAuthStore.getState().hydrate();
    const recheck = () => {
      if (document.hidden || !useAuthStore.getState().ready) return;
      const id = useAuthStore.getState().user?.id;
      void api.get('/auth/session').then(({ data }) => {
        if (id !== data.user?.id && id === useAuthStore.getState().user?.id) window.location.reload();
      }).catch(() => { /* A temporary offline state should not discard a draft. */ });
    };
    document.addEventListener('visibilitychange', recheck);
    window.addEventListener('pageshow', recheck);
    return () => {
      document.removeEventListener('visibilitychange', recheck);
      window.removeEventListener('pageshow', recheck);
    };
  }, []);

  if (!ready) return <div role="status" className="p-8">Abriendo el estudio…</div>;
  return <><AppRouter /><Toaster position="top-right" /></>;
}
