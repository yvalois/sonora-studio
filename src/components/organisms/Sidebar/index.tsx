import { Link } from 'react-router-dom';
import { useSidebar } from '@/contexts/SidebarContext';
import { useAuthStore } from '@/store/useAuthStore';
import MenuItem from '@/components/molecules/MenuItem';
import type { MenuItemProps } from '@/components/molecules/MenuItem/types';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';

type SidebarProps = {
  topItems: MenuItemProps[];
  bottomItems: MenuItemProps[];
  logo: React.ReactNode;
  name: string;
};

export default function Sidebar({ topItems, bottomItems, name }: SidebarProps) {
  const { isCollapsed, isMobile, toggleSidebar } = useSidebar();
  const credits = useAuthStore((state) => state.songCount);
  const user = useAuthStore(state => state.user);
  if (isMobile) return null;
  return (
    <aside className={'studio-sidebar ' + (isCollapsed ? 'w-20' : 'w-64')}>
      <div>
        <Link to="/" className="flex items-center gap-3 px-4 pb-5 pt-6" aria-label="Sonora Studio, inicio">
          <img src="/sonora.svg" alt="" className="h-10 w-10 shrink-0" />
          {!isCollapsed && <strong className="text-lg tracking-tight">{name}</strong>}
        </Link>
        {!isCollapsed && user && <Link className="block px-5 pb-5 text-sm text-teal-100" to="/pricing">
          <span className="block truncate font-semibold text-white">{user.name}</span>
          {credits ?? '…'} créditos
        </Link>}
        <nav className="space-y-1 px-2" aria-label="Navegación del estudio">
          {topItems.map((item) => <MenuItem key={item.text} {...item} />)}
        </nav>
      </div>
      <div className="space-y-2 border-t border-white/15 p-3">
        {bottomItems.map((item) => <MenuItem key={item.text} {...item} />)}
        <button className="flex w-full items-center gap-2 rounded-lg p-3 text-sm hover:bg-white/10"
          onClick={toggleSidebar} aria-label={isCollapsed ? 'Expandir menú' : 'Contraer menú'}>
          {isCollapsed ? <PanelLeftOpen size={20} /> : <><PanelLeftClose size={20} /> Contraer menú</>}
        </button>
      </div>
    </aside>
  );
}
