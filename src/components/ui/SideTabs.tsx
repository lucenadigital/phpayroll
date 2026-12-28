'use client';

import { useEffect, useState } from 'react';

export interface SideTab { id: string; label: string; icon: React.ReactNode; content: React.ReactNode }

/** Sidebar navigation. All panels stay mounted, so half-typed forms are kept when switching. */
export function SideTabs({ tabs }: { tabs: SideTab[] }) {
  const [active, setActive] = useState(tabs[0].id);

  useEffect(() => {
    const fromUrl = window.location.hash.slice(1);
    if (tabs.some((t) => t.id === fromUrl)) setActive(fromUrl);
  }, []);

  function open(id: string) {
    setActive(id);
    window.history.replaceState(null, '', `#${id}`);
  }

  return (
    <div className="grid w-full gap-4 md:grid-cols-[13rem_minmax(0,1fr)] md:items-start">
      <nav className="flex gap-1 overflow-x-auto rounded-xl border border-line bg-card p-2 md:sticky md:top-20 md:flex-col">
        {tabs.map((t) => (
          <button key={t.id} type="button" onClick={() => open(t.id)} aria-current={t.id === active ? 'page' : undefined}
            className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm font-medium ${
              t.id === active ? 'bg-accent-soft text-ink' : 'text-ink-muted hover:bg-surface hover:text-ink'}`}>
            {t.icon}
            {t.label}
          </button>
        ))}
      </nav>
      <div className="min-w-0">
        {tabs.map((t) => (
          <div key={t.id} hidden={t.id !== active}>{t.content}</div>
        ))}
      </div>
    </div>
  );
}
