// contexts/SidebarContext.tsx
import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

type SidebarContextType = {
  isCollapsed: boolean;
  isMobile: boolean;
  toggleSidebar: () => void;
};

const SidebarContext = createContext<SidebarContextType | undefined>(undefined);

export const SidebarProvider = ({ children }: { children: ReactNode }) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

// contexts/SidebarContext.tsx
useEffect(() => {
  const handleResize = () => {
    const width = window.innerWidth;
    const mobile = width < 768; // Tablet: 768px - 1024px (Tailwind md:)
    const tablet = width >= 768 && width < 1024; // Nuevo breakpoint

    setIsMobile(mobile);
    setIsCollapsed(mobile || tablet); // Colapsar en mobile Y tablet
  };

  handleResize();
  window.addEventListener('resize', handleResize);
  return () => window.removeEventListener('resize', handleResize);
}, []);

  const toggleSidebar = () => setIsCollapsed(!isCollapsed);

  return (
    <SidebarContext.Provider value={{ isCollapsed, isMobile, toggleSidebar }}>
      {children}
    </SidebarContext.Provider>
  );
};

export const useSidebar = () => {
  const context = useContext(SidebarContext);
  if (!context) throw new Error('useSidebar must be used within SidebarProvider');
  return context;
};