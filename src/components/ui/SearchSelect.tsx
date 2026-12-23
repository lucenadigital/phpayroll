'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Search, ChevronLeft, ChevronRight, X } from 'lucide-react';

export interface GuardOption {
  id: string;
  employeeCode: string;
  fullName: string;
  siteNames: string[];
}

interface Props {
  guards: GuardOption[];
  selectedId: string;
  sites: string[];
}

export function GuardSearchPicker({ guards, selectedId, sites }: Props) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = guards.find((g) => g.id === selectedId) ?? guards[0];
  const [query, setQuery] = useState('');
  const [siteFilter, setSiteFilter] = useState('ALL');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return guards.filter((g) => {
      const matchesSite = siteFilter === 'ALL' || g.siteNames.includes(siteFilter);
      const matchesText =
        !q ||
        g.fullName.toLowerCase().includes(q) ||
        g.employeeCode.toLowerCase().includes(q);
      return matchesSite && matchesText;
    });
  }, [guards, query, siteFilter]);

  const currentIdx = filtered.findIndex((g) => g.id === selected?.id);

  function selectGuard(id: string) {
    setOpen(false);
    setQuery('');
    router.push(`/payroll?employeeId=${id}`);
  }

  function stepGuard(delta: -1 | 1) {
    if (filtered.length === 0) return;
    const nextIdx = currentIdx === -1 ? 0 : (currentIdx + delta + filtered.length) % filtered.length;
    selectGuard(filtered[nextIdx].id);
  }

  return (
    <div ref={containerRef} className="flex flex-wrap items-center gap-2">
      {/* Site Filter Dropdown */}
      <select
        value={siteFilter}
        onChange={(e) => setSiteFilter(e.target.value)}
        aria-label="Filter by Site"
        className="rounded-lg border border-line bg-card px-2.5 py-2 text-xs font-medium text-ink"
      >
        <option value="ALL">All Sites ({guards.length} Employees)</option>
        {sites.map((s) => (
          <option key={s} value={s}>{s}</option>
        ))}
      </select>

      {/* Auto-Suggest Search Box */}
      <div className="relative w-64 sm:w-72">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
        <input
          type="text"
          value={open ? query : `${selected?.employeeCode} • ${selected?.fullName}`}
          onFocus={() => {
            setQuery('');
            setOpen(true);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="Type employee name or ID..."
          className="w-full rounded-lg border border-line bg-card py-2 pr-7 pl-8 text-xs font-medium text-ink focus:outline-none"
        />
        {open && query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="absolute top-1/2 right-2 -translate-y-1/2 text-ink-muted hover:text-ink"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}

        {open && (
          <div className="ui-animate-in absolute right-0 left-0 z-50 mt-1 max-h-60 overflow-y-auto rounded-xl border border-line bg-card p-1 shadow-lg">
            {filtered.length === 0 ? (
              <p className="px-3 py-2 text-xs text-ink-muted">No matching employee found.</p>
            ) : (
              filtered.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => selectGuard(g.id)}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition ${
                    g.id === selected?.id ? 'bg-slate-900 text-white' : 'hover:bg-surface'
                  }`}
                >
                  <span className="font-medium">
                    {g.employeeCode} • {g.fullName}
                  </span>
                  <span className="truncate pl-2 text-[10px] opacity-75">
                    {g.siteNames.join(', ') || 'No shifts'}
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Prev / Next Employee Stepper */}
      <div className="flex items-center rounded-lg border border-line bg-card">
        <button
          type="button"
          onClick={() => stepGuard(-1)}
          title="Previous Employee"
          className="p-2 text-ink-muted transition hover:text-ink"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <span className="border-x border-line px-2 text-[11px] text-ink-muted">
          {currentIdx >= 0 ? `${currentIdx + 1}/${filtered.length}` : `0/${filtered.length}`}
        </span>
        <button
          type="button"
          onClick={() => stepGuard(1)}
          title="Next Employee"
          className="p-2 text-ink-muted transition hover:text-ink"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
