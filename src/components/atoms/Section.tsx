import { ChevronDown, ChevronUp } from 'lucide-react';

type SectionProps = {
  title: string;
  open: boolean;
  toggle: () => void;
  children: React.ReactNode;
  right?: React.ReactNode;
};

export default function Section({ title, open, toggle, children, right }: SectionProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <button type="button" className="flex items-center gap-2 font-semibold text-slate-700"
          aria-expanded={open} onClick={toggle}>
          {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}{title}
        </button>
        {right}
      </div>
      {open && <div className="pt-1">{children}</div>}
    </div>
  );
}
