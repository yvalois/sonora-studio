// components/organisms/MobileNav/index.tsx
import { useState } from 'react';
import { MoreHorizontal} from 'lucide-react';
import IconButton from '../../atoms/IconButton';
import BottomSheet from '../BottomSheet';
import { LucideIcon } from 'lucide-react';
import { useSidebar } from '@/contexts/SidebarContext';
import { useNavigate } from 'react-router-dom';

type MenuAction = {
  type: 'navigate' | 'custom';
  path?: string; // Solo para tipo 'navigate'
  handler?: () => void; // Para tipos 'custom'
};

type MobileNavProps = {
  mainItems: Array<{
    icon: LucideIcon;
    text: string;
    onClick?: () => void;
    action: MenuAction;
    isActive?: boolean;
  }>;
  moreItems: Array<{
    icon: LucideIcon;
    text: string;
    onClick?: () => void;
    action: MenuAction;
    isActive?: boolean;
  }>;
};

const MobileNav = ({ mainItems, moreItems }: MobileNavProps) => {
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const {isMobile} = useSidebar();
  const navigate = useNavigate();

  if (!isMobile) return null;

  const handleClick = (action:MenuAction) => {
    switch (action.type) {
      case 'navigate':
        action.path && navigate(action.path);
        break;
      case 'custom':
        action.handler?.();
        break;
    }
  };


  return (
    <>
      <nav className="sonora-mobile-nav fixed bottom-0 w-full border-t bg-[#00606A] text-white z-30">
        <div className="flex justify-around p-2">
          {mainItems.map((item) => (
            <IconButton key={item.text} text={item.text} icon={item.icon}
              onClick={() => handleClick(item.action)} isActive={item.isActive} />
          ))}
          <IconButton
            icon={MoreHorizontal}
            text="Más"
            onClick={() => setIsSheetOpen(true)}
          />
        </div>
      </nav>

      <BottomSheet
        isOpen={isSheetOpen}
        onClose={() => setIsSheetOpen(false)}
        items={moreItems}
      />
    </>
  );
};

export default MobileNav;
