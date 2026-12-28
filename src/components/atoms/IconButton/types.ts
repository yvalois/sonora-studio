import {LucideIcon} from 'lucide-react';

export type MenuAction = {
  type: 'navigate' | 'custom';
  path?: string; // Solo para tipo 'navigate'
  handler?: () => void; // Para tipos 'custom'
};


export type IconButtonProps = {
    icon: LucideIcon; // Tipo de react-lucide
    text: string | undefined;
    label?: string;
    isActive?: boolean;
    variant?: 'default' | 'ghost';
    onClick?: () => void;
    className?: string;
  };
