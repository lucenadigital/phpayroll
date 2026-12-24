'use client';

import { showAlert, showToast } from '@/components/ui/Dialog';
import { useRef, useState } from 'react';
import { createDtrEntry } from '@/modules/payroll/actions/dtr';

interface Props {
  employees: { id: string; employeeCode: string; firstName: string; lastName: string }[];
  sites: { id: string; siteName: string }[];
  isBusiness?: boolean;
}

function getDefaultShiftTimes(mode: 'NIGHT' | 'DAY' | 'STORE' | 'MID') {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');

  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const ty = tomorrow.getFullYear();
  const tm = String(tomorrow.getMonth() + 1).padStart(2, '0');
  const td = String(tomorrow.getDate()).padStart(2, '0');

  if (mode === 'STORE') {
    return { start: `${y}-${m}-${d}T08:00`, end: `${y}-${m}-${d}T17:00` };
  }
  if (mode === 'MID') {
    return { start: `${y}-${m}-${d}T12:00`, end: `${y}-${m}-${d}T21:00` };
  }
  if (mode === 'DAY') {
    return { start: `${y}-${m}-${d}T07:00`, end: `${y}-${m}-${d}T19:00` };
  }
  return { start: `${y}-${m}-${d}T19:00`, end: `${ty}-${tm}-${td}T07:00` };
}

export function AddDtrForm({ employees, sites, isBusiness = false }: Props) {
  const ref = useRef<HTMLFormElement>(null);
  const defaultMode = isBusiness ? 'STORE' : 'NIGHT';
  const initial = getDefaultShiftTimes(defaultMode);
  const [saving, setSaving] = useState(false);
  const [shiftStart, setShiftStart] = useState(initial.start);
  const [shiftEnd, setShiftEnd] = useState(initial.end);

  function applyPreset(mode: 'NIGHT' | 'DAY' | 'STORE' | 'MID') {
    const next = getDefaultShiftTimes(mode);
    setShiftStart(next.start);
    setShiftEnd(next.end);
  }

  return (
    <form
      ref={ref}
      onSubmit={async (e) => {
        // onSubmit keeps what was typed when there is an error
        e.preventDefault();
        if (saving) return;
        setSaving(true);
        try {
          const result = await createDtrEntry(new FormData(e.currentTarget));
          if (result?.error) {
            setSaving(false);
            await showAlert(result.error);
            return;
          }
          ref.current?.reset();
          applyPreset(defaultMode);
          showToast('Shift saved');
        } finally {
          setSaving(false);
        }
      }}
      className="grid grid-cols-1 gap-3 sm:grid-cols-6"
    >
      <div className="flex items-center gap-2 sm:col-span-6">
        <span className="text-[11px] text-ink-muted">Quick Preset:</span>
        <button
          type="button"
          onClick={() => applyPreset(isBusiness ? 'STORE' : 'NIGHT')}
          className="rounded border border-line bg-surface px-2.5 py-1 text-[11px] font-medium hover:opacity-80"
        >
          {isBusiness ? 'Day (8:00 AM → 5:00 PM)' : 'Night Shift (7:00 PM → 7:00 AM)'}
        </button>
        <button
          type="button"
          onClick={() => applyPreset(isBusiness ? 'MID' : 'DAY')}
          className="rounded border border-line bg-surface px-2.5 py-1 text-[11px] font-medium hover:opacity-80"
        >
          {isBusiness ? 'Mid (12:00 PM → 9:00 PM)' : 'Day Shift (7:00 AM → 7:00 PM)'}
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

      <label className="flex items-center gap-2 text-xs text-ink-muted sm:col-span-6">
        <span>Unpaid break (minutes, blank = company default)</span>
        <input name="breakMinutes" type="number" min={0} step={1} className="w-20 rounded border border-line bg-surface px-2 py-1 text-ink" />
      </label>

      <div className="flex items-center justify-between sm:col-span-6">
        <label className="flex items-center gap-1.5 text-xs text-ink-muted">
          <input name="isRestDay" type="checkbox" />
          <span>Rest Day +30% (automatic on set rest days; tick for a one-off)</span>
        </label>

        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white transition hover:bg-accent-hover disabled:opacity-50"
        >
          {saving ? 'Saving...' : '+ Log & Approve Shift'}
        </button>
      </div>
    </form>
  );
}
