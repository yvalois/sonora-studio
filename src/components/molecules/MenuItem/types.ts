// components/molecules/MenuItem/types.ts
import { LucideIcon } from 'lucide-react';

export type MenuAction = {
  type: 'navigate' | 'custom';
  path?: string; // Solo para tipo 'navigate'
  handler?: () => void; // Para tipos 'custom'
};

export interface MenuItemProps {
  icon: LucideIcon;
  text: string;
  isActive?: boolean;
  action: MenuAction;
}