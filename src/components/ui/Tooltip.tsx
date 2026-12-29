import { ReactNode } from 'react';

interface TooltipProps {
  label: string;
  children: ReactNode;
  align?: 'center' | 'end'; // 'end' for triggers near the right edge
}

export function Tooltip({ label, children, align = 'center' }: TooltipProps) {
  return (
    <span className="group relative inline-flex items-center">
      {children}
      <span
        role="tooltip"
        className={`ui-tooltip absolute bottom-full z-50 mb-1 whitespace-nowrap rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-normal text-amber-950 ${align === 'end' ? 'right-0' : 'left-1/2 -translate-x-1/2'}`}
      >
        {label}
      </span>
    </span>
  );
}
