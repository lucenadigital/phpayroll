// src/app/kiosk/components/StaffSelector.tsx
'use client';

import { useState } from 'react';
import { Search } from 'lucide-react';
import type { LocalClientSite, LocalDtrEntry, LocalEmployee } from '@/modules/offline/db';

interface StaffSelectorProps {
  sites: LocalClientSite[];
  selectedSiteId: string;
  onSelectSite: (siteId: string) => void;
  employees: LocalEmployee[];
  selectedEmpId: string;
  onSelectEmployee: (empId: string) => void;
  activeShifts: Record<string, LocalDtrEntry>;
}

export function StaffSelector({
  sites,
  selectedSiteId,
  onSelectSite,
  employees,
  selectedEmpId,
  onSelectEmployee,
  activeShifts,
}: StaffSelectorProps) {
  const [query, setQuery] = useState('');

  const filtered = employees.filter((emp) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    const fullName = `${emp.firstName} ${emp.lastName}`.toLowerCase();
    return fullName.includes(q) || emp.employeeCode.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-4">
      <div>
        <label className="text-xs font-medium uppercase tracking-wider text-ink-muted">
          Branch / Post Location
        </label>
        <select
          value={selectedSiteId}
          onChange={(e) => onSelectSite(e.target.value)}
          className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
        >
          {sites.map((s) => (
            <option key={s.id} value={s.id}>
              {s.siteName}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="text-xs font-medium uppercase tracking-wider text-ink-muted">
          Select Staff Member
        </label>

        <div className="relative mt-1.5">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name or ID (e.g. Juan, EMP-001)..."
            className="w-full rounded-xl border border-line bg-surface py-2 pl-9 pr-3 text-sm text-ink placeholder-ink-muted focus:border-accent focus:outline-none"
          />
        </div>

        <div className="mt-2 grid max-h-44 gap-2 overflow-y-auto pr-1">
          {filtered.length === 0 ? (
            <p className="py-3 text-center text-xs text-ink-muted">No matching staff found.</p>
          ) : (
            filtered.map((emp) => {
              const active = emp.id === selectedEmpId;
              const clockedIn = Boolean(activeShifts[emp.id]);
              return (
                <button
                  key={emp.id}
                  type="button"
                  onClick={() => onSelectEmployee(emp.id)}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition ${
                    active
                      ? 'border-accent bg-accent-soft/40 text-ink'
                      : 'border-line bg-surface text-ink hover:border-accent/60'
                  }`}
                >
                  <div>
                    <p className="text-sm font-semibold">
                      {emp.firstName} {emp.lastName}
                    </p>
                    <p className="text-xs text-ink-muted">{emp.employeeCode}</p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      clockedIn
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-line text-ink-muted'
                    }`}
                  >
                    {clockedIn ? 'ON SHIFT' : 'OFF'}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
