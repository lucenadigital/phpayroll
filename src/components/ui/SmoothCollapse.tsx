'use client';

import { useState, ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

interface SmoothCollapseProps {
  title: ReactNode;
  subtitle?: string;
  defaultOpen?: boolean;
  badge?: ReactNode;
  children: ReactNode;
}

export function SmoothCollapse({
  title,
  subtitle,
  defaultOpen = false,
  badge,
  children,
}: SmoothCollapseProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50"
      >
        <div>
          <div className="font-medium text-slate-900">{title}</div>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-2">
          {badge}
          <ChevronDown
            className={`h-4 w-4 text-slate-500 transition-transform duration-200 ${
              open ? 'rotate-180' : ''
            }`}
          />
        </div>
      </button>

      <div className="ui-collapse" data-open={open}>
        <div className="ui-collapse-inner">
          <div className="border-t border-slate-100 px-4 py-3">{children}</div>
        </div>
      </div>
    </div>
  );
}
