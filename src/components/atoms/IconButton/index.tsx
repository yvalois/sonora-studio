// components/atoms/IconButton/index.tsx
import { IconButtonProps } from './types';

const IconButton = ({
  icon: Icon,
  text,
  label,
  isActive = false,
  className = '',
  ...props
}: IconButtonProps) => (



  <button
    aria-label={label ?? text}
    className={`flex items-center gap-3 p-2 rounded-lg transition-all ${
      isActive
        ? 'bg-[#087e89] text-white shadow-sm'
        : 'bg-transparent text-white'
    } ${className}`}
    {...props}
  >
    <Icon className="h-5 w-5" />
    {text && <span className="text-sm">{text}</span>}
  </button>
);

export default IconButton;
