'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';

interface Props {
  name: string;
  company: string;
  role: string;
  mainLinks: React.ReactNode; // shown in the drawer only; wide screens have them in the top bar
  children: React.ReactNode; // account items
}

/** Profile dropdown on wide screens, side drawer on phones and tablets. */
export function AppMenu({ name, company, role, mainLinks, children }: Props) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Menu"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-card text-ink lg:rounded-full lg:border-0 lg:bg-accent lg:text-xs lg:font-bold lg:text-accent-ink">
        <Menu className="h-5 w-5 lg:hidden" />
        <span className="hidden lg:inline">{initials}</span>
      </button>

      {open && <div aria-hidden onClick={() => setOpen(false)} className="fixed inset-0 z-40 h-screen bg-black/40 lg:bg-transparent" />}

      {/* Stays mounted while closed, so the theme toggle can apply the saved theme on load */}
      <div onClick={(e) => (e.target as HTMLElement).closest('a') && setOpen(false)}
        className={`${open ? 'block' : 'hidden'} fixed right-0 top-0 z-50 h-dvh w-72 overflow-y-auto border-l border-line bg-card p-3 text-left shadow-lg lg:absolute lg:top-full lg:mt-2 lg:h-auto lg:w-60 lg:rounded-xl lg:border`}>
        <div className="flex items-start justify-between gap-2 border-b border-line px-2 pb-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-ink">{name}</p>
            <p className="truncate text-xs text-ink-muted">{company}</p>
            <p className="text-[11px] font-medium text-ink-muted">{role}</p>
          </div>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="p-1 text-ink-muted lg:hidden">
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav className="flex flex-col gap-1 border-b border-line py-2 lg:hidden [&>a]:py-3 [&>a]:text-sm">{mainLinks}</nav>
        <div className="flex flex-col gap-1 pt-2">{children}</div>
      </div>
    </div>
  );
}
