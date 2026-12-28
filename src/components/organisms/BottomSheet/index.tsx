// components/organisms/BottomSheet/index.tsx
import { motion, AnimatePresence } from 'framer-motion';
import IconButton from '../../atoms/IconButton';
import { LucideIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/useAuthStore';

type BottomSheetProps = {
  isOpen: boolean;
  onClose: () => void;
  items: Array<{
    icon: LucideIcon;
    text: string;
    onClick?: () => void;
    action: MenuAction;
    isActive?: boolean;
  }>;
};

type MenuAction = {
  type: 'navigate' | 'custom';
  path?: string; // Solo para tipo 'navigate'
  handler?: () => void; // Para tipos 'custom'
};

const BottomSheet = ({ isOpen, onClose, items }: BottomSheetProps) => {
  const navigate = useNavigate();
  const songCount = useAuthStore((state) => state.songCount);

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
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/30 z-[60]"
            onClick={onClose}
          />

          {/* Sheet */}
          <motion.div
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 100) onClose();
            }}
            initial={{ y: '100%' }}
            animate={{ y: '0%' }}
            exit={{ y: '100%' }}
            className="fixed bottom-0 w-full rounded-t-2xl bg-[#00606A] z-[61] shadow-xl p-4"
          >
            <div className="flex justify-center mb-2">
              <div className="w-12 h-1 bg-gray-300 rounded-full" />
            </div>

            <div className="flex flex-col gap-2">
                  <div className="flex text-white justify-center ml-2">             {songCount !== null && `Créditos restantes: ${songCount}`}
</div>

              {items.map((item, index) => (
                <IconButton
                  key={index}
                  text={item.text} icon={item.icon}
                  className="justify-start px-4 py-3"
                  onClick={() => { handleClick(item.action); onClose(); }}
                  isActive={item.isActive}
                />
              ))}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default BottomSheet;
