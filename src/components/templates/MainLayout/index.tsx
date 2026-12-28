import { useEffect } from 'react';
import { CreditCard, House, LogIn, LogOut, Music, UserPlus, WandSparkles } from 'lucide-react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import Sidebar from '@/components/organisms/Sidebar';
import MobileNav from '@/components/organisms/MobileNav';
import AudioPlayerV2 from '@/components/molecules/AudioPlayerV2';
import { SidebarProvider, useSidebar } from '@/contexts/SidebarContext';
import { useMusicStore } from '@/store/useMusicStore';
import { useAuthStore } from '@/store/useAuthStore';
import { getApiError } from '@/lib/axios';
import type { MenuItemProps } from '@/components/molecules/MenuItem/types';

function StudioLayout() {
  const { isCollapsed, isMobile } = useSidebar();
  const currentSong = useMusicStore(s => s.currentSong);
  const { songCount, user, logout } = useAuthStore();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => {
    if (user) void useMusicStore.getState().fetchSongs();
  }, [user]);
  const items = [
    { icon: House, text: 'Inicio', path: '/' },
    { icon: WandSparkles, text: 'Crear', path: '/generator' },
    { icon: Music, text: 'Biblioteca', path: '/libreria' },
    { icon: CreditCard, text: 'Planes', path: '/pricing' }
  ].map(({ icon, text, path }) => ({
    icon, text, action: { type: 'navigate' as const, path },
    isActive: pathname === path || (path === '/libreria' && pathname.startsWith('/songpage/'))
      || (path === '/pricing' && pathname.startsWith('/payment'))
  }));
  const account: MenuItemProps[] = user ? [
    { icon: LogOut, text: 'Cerrar sesión', action: { type: 'custom',
      handler: () => { void logout().catch(e => toast.error(getApiError(e))); }
    } }
  ] : [
    { icon: LogIn, text: 'Iniciar sesión', action: { type: 'navigate', path: '/auth/login' } },
    { icon: UserPlus, text: 'Crear cuenta', action: { type: 'navigate', path: '/auth/register' } }
  ];

  return (
    <div className={currentSong ? 'with-player' : ''}>
      <Sidebar topItems={items} bottomItems={account} name="Sonora Studio" logo={<img src="/sonora.svg" alt="" />} />
      <header className="studio-mobile-header md:hidden">
        <Link to="/" className="flex items-center gap-2"><img src="/sonora.svg" alt="" /><strong>Sonora Studio</strong></Link>
        <Link className="ml-auto text-sm" to={user ? '/pricing' : '/auth/login'}>
          {user ? (songCount ?? '…') + ' créditos' : 'Iniciar sesión'}
        </Link>
      </header>
      <main className="studio-main min-h-screen bg-[#f7f8f6] text-[#172e30] transition-[margin] duration-300"
        style={{ marginLeft: isMobile ? 0 : isCollapsed ? '5rem' : '16rem' }}>
        <div className={currentSong ? 'pb-56 md:pb-32' : 'pb-24 md:pb-8'}><Outlet /></div>
      </main>
      {currentSong && <AudioPlayerV2 />}
      <MobileNav mainItems={items} moreItems={account} />
    </div>
  );
}

export default function MainLayout() {
  return <SidebarProvider><StudioLayout /></SidebarProvider>;
}
