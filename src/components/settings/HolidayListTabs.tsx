'use client';

import { ConfirmButton } from '@/components/ui/ConfirmButton';
import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { deleteHoliday } from '@/modules/payroll/actions/settings';

export interface HolidayRow {
  id: string;
  holidayDate: string;
  name: string;
  holidayType: 'REGULAR' | 'SPECIAL_NON_WORKING' | 'SPECIAL_WORKING';
}

export function HolidayListTabs({ holidays }: { holidays: HolidayRow[] }) {
  const years = useMemo(() => {
    const set = new Set<string>(['2026', '2027']);
    for (const h of holidays) set.add(h.holidayDate.slice(0, 4));
    return Array.from(set).sort();
  }, [holidays]);

  const [selectedYear, setSelectedYear] = useState<string>('2026');

  const visibleHolidays = useMemo(() => {
    if (selectedYear === 'ALL') return holidays;
    return holidays.filter((h) => h.holidayDate.startsWith(selectedYear));
  }, [holidays, selectedYear]);

  return (
    <div className="space-y-3">
      {/* Year Tabs Bar */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-line pb-2.5">
        {years.map((yr) => {
          const count = holidays.filter((h) => h.holidayDate.startsWith(yr)).length;
          const active = selectedYear === yr;
          return (
            <button
              key={yr}
              type="button"
              onClick={() => setSelectedYear(yr)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? 'bg-accent text-white'
                  : 'border border-line bg-surface text-ink-muted hover:text-ink'
              }`}
            >
              {yr} ({count})
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setSelectedYear('ALL')}
          className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
            selectedYear === 'ALL'
              ? 'bg-accent text-white'
              : 'border border-line bg-surface text-ink-muted hover:text-ink'
          }`}
        >
          All ({holidays.length})
        </button>
      </div>

      {/* Filtered Holiday Rows */}
      <div className="ui-animate-in divide-y divide-line rounded-lg border border-line text-xs">
        {visibleHolidays.length === 0 ? (
          <p className="p-3 text-ink-muted">No holidays recorded for {selectedYear}.</p>
        ) : (
          visibleHolidays.map((h) => (
            <div key={h.id} className="flex items-center justify-between px-3 py-2">
              <div>
                <span className="font-semibold">{h.holidayDate}</span> — {h.name}{' '}
                <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700">
                  {h.holidayType}
                </span>
              </div>
              <form
                action={async () => {
                  await deleteHoliday(h.id);
                }}
              >
                <ConfirmButton message={`Delete the holiday "${h.name}"?`} className="text-red-600 hover:opacity-75" title="Remove">
                  <Trash2 className="h-3.5 w-3.5" />
                </ConfirmButton>
              </form>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
