import { useNavigate } from 'react-router-dom';
import { useSidebar } from '@/contexts/SidebarContext';
import IconButton from '@/components/atoms/IconButton';
import type { MenuItemProps } from './types';

export default function MenuItem({ icon, text, isActive, action }: MenuItemProps) {
  const navigate = useNavigate();
  const { isCollapsed } = useSidebar();
  function activate() {
    if (action.type === 'navigate' && action.path) navigate(action.path);
    else if (action.type === 'custom') action.handler?.();
  }
  return (
    <IconButton icon={icon} label={text} text={isCollapsed ? undefined : text} onClick={activate}
      isActive={isActive} className="flex w-full items-center gap-3 rounded-xl p-3 text-white hover:bg-white/15" />
  );
}
