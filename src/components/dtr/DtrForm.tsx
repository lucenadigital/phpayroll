'use client';

import { useRef, useState } from 'react';
import { createDtrEntry } from '@/modules/payroll/actions/dtr';

interface Props {
  employees: { id: string; employeeCode: string; firstName: string; lastName: string }[];
  sites: { id: string; siteName: string }[];
}

function getDefaultShiftTimes(mode: 'NIGHT' | 'DAY') {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');

  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const ty = tomorrow.getFullYear();
  const tm = String(tomorrow.getMonth() + 1).padStart(2, '0');
  const td = String(tomorrow.getDate()).padStart(2, '0');

  if (mode === 'DAY') {
    return { start: `${y}-${m}-${d}T07:00`, end: `${y}-${m}-${d}T19:00` };
  }
  return { start: `${y}-${m}-${d}T19:00`, end: `${ty}-${tm}-${td}T07:00` };
}

export function AddDtrForm({ employees, sites }: Props) {
  const ref = useRef<HTMLFormElement>(null);
  const initial = getDefaultShiftTimes('NIGHT');
  const [shiftStart, setShiftStart] = useState(initial.start);
  const [shiftEnd, setShiftEnd] = useState(initial.end);

  function applyPreset(mode: 'NIGHT' | 'DAY') {
    const next = getDefaultShiftTimes(mode);
    setShiftStart(next.start);
    setShiftEnd(next.end);
  }

  return (
    <form
      ref={ref}
      action={async (fd) => {
        await createDtrEntry(fd);
        ref.current?.reset();
        applyPreset('NIGHT');
      }}
      className="grid grid-cols-1 gap-3 sm:grid-cols-6"
    >
      <div className="flex items-center gap-2 sm:col-span-6">
        <span className="text-[11px] text-ink-muted">Quick Preset:</span>
        <button
          type="button"
          onClick={() => applyPreset('NIGHT')}
          className="rounded border border-line bg-surface px-2.5 py-1 text-[11px] font-medium hover:opacity-80"
        >
          Night Shift (7:00 PM → 7:00 AM)
        </button>
        <button
          type="button"
          onClick={() => applyPreset('DAY')}
          className="rounded border border-line bg-surface px-2.5 py-1 text-[11px] font-medium hover:opacity-80"
        >
          Day Shift (7:00 AM → 7:00 PM)
        </button>
      </div>

      <select
        name="employeeId"
        required
        className="rounded-lg border border-line bg-surface px-3 py-2 text-xs sm:col-span-2"
      >
        <option value="">Select Employee...</option>
        {employees.map((e) => (
          <option key={e.id} value={e.id}>
            {e.employeeCode} — {e.lastName}, {e.firstName}
          </option>
        ))}
      </select>

      <select
        name="siteId"
        required
        className="rounded-lg border border-line bg-surface px-3 py-2 text-xs sm:col-span-2"
      >
        <option value="">Select Assigned Site (Rate Card)...</option>
        {sites.map((s) => (
          <option key={s.id} value={s.id}>{s.siteName}</option>
        ))}
      </select>

      <div>
        <label className="mb-1 block text-[11px] text-ink-muted">Shift Start (Manila)</label>
        <input
          name="shiftStart"
          type="datetime-local"
          required
          value={shiftStart}
          onChange={(e) => setShiftStart(e.target.value)}
          className="w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs"
        />
      </div>

      <div>
        <label className="mb-1 block text-[11px] text-ink-muted">Shift End (Manila)</label>
        <input
          name="shiftEnd"
          type="datetime-local"
          required
          value={shiftEnd}
          onChange={(e) => setShiftEnd(e.target.value)}
          className="w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs"
        />
      </div>

      <div className="flex items-center justify-between sm:col-span-6">
        <label className="flex items-center gap-1.5 text-xs text-ink-muted">
          <input name="isRestDay" type="checkbox" />
          <span>Worked on Scheduled Rest Day (+30%)</span>
        </label>

        <button
          type="submit"
          className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-slate-800"
        >
          + Log & Approve Shift
        </button>
      </div>
    </form>
  );
}
