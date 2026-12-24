'use client';

import { ConfirmButton } from '@/components/ui/ConfirmButton';
import { useMemo, useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import { toggleDtrStatus, deleteDtrEntry } from '@/modules/payroll/actions/dtr';

export interface DtrLogRow {
  id: string;
  employeeName: string;
  siteId: string;
  siteName: string;
  shiftWindowLabel: string;
  dateKey: string; // YYYY-MM-DD
  isRestDay: boolean;
  appliedDailyRate: string;
  status: 'DRAFT' | 'APPROVED';
}

interface Props {
  entries: DtrLogRow[];
  sites: { id: string; siteName: string }[];
}

export function DtrLogTabs({ entries, sites }: Props) {
  const [selectedSite, setSelectedSite] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((row) => {
      const matchSite = selectedSite === 'ALL' || row.siteId === selectedSite;
      const matchName = !q || row.employeeName.toLowerCase().includes(q);
      const matchDate = !dateFilter || row.dateKey === dateFilter;
      return matchSite && matchName && matchDate;
    });
  }, [entries, selectedSite, search, dateFilter]);

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-card shadow-xs">
      {/* Header + Search & Date Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <h2 className="text-sm font-semibold">
          Logged Shifts ({filtered.length}{filtered.length !== entries.length ? ` of ${entries.length}` : ''})
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter employee name..."
              className="rounded-lg border border-line bg-surface py-1.5 pr-3 pl-8 text-xs"
            />
          </div>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs"
          />
          {dateFilter && (
            <button
              type="button"
              onClick={() => setDateFilter('')}
              className="text-xs text-ink-muted underline hover:text-ink"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Store / Site Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-line bg-surface/50 px-4 py-2">
        <button
          type="button"
          onClick={() => setSelectedSite('ALL')}
          className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition ${
            selectedSite === 'ALL'
              ? 'bg-accent text-white'
              : 'border border-line bg-card text-ink-muted hover:text-ink'
          }`}
        >
          All Sites ({entries.length})
        </button>

        {sites.map((s) => {
          const count = entries.filter((e) => e.siteId === s.id).length;
          const active = selectedSite === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelectedSite(s.id)}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? 'bg-accent text-white'
                  : 'border border-line bg-card text-ink-muted hover:text-ink'
              }`}
            >
              {s.siteName} ({count})
            </button>
          );
        })}
      </div>

      {/* Filtered Table */}
      <div className="ui-animate-in overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-line bg-surface text-ink-muted">
            <tr>
              <th className="px-4 py-2.5">Employee</th>
              <th className="px-4 py-2.5">Assigned Site</th>
              <th className="px-4 py-2.5">Shift Window</th>
              <th className="px-4 py-2.5">Applied Rate</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-ink-muted">
                  No shifts match your filter.
                </td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr key={row.id}>
                  <td className="px-4 py-2.5 font-medium">{row.employeeName}</td>
                  <td className="px-4 py-2.5">{row.siteName}</td>
                  <td className="px-4 py-2.5 text-ink-muted">
                    {row.shiftWindowLabel}
                    {row.isRestDay && <span className="ml-1 text-amber-600">(Rest Day)</span>}
                  </td>
                  <td className="px-4 py-2.5 font-semibold">₱{row.appliedDailyRate}/day</td>
                  <td className="px-4 py-2.5">
                    <form
                      action={async () => {
                        await toggleDtrStatus(row.id, row.status);
                      }}
                    >
                      <button
                        type="submit"
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          row.status === 'APPROVED'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {row.status}
                      </button>
                    </form>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <form
                      action={async () => {
                        await deleteDtrEntry(row.id);
                      }}
                    >
                      <ConfirmButton message={`Delete the shift of ${row.employeeName}, ${row.shiftWindowLabel}?`} className="text-red-600 hover:opacity-75" title="Delete">
                        <Trash2 className="h-3.5 w-3.5" />
                      </ConfirmButton>
                    </form>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
