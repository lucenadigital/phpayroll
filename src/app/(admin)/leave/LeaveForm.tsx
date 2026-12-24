'use client';

import { useState } from 'react';
import { addLeave } from '@/modules/leave/actions';
import { LEAVE_TYPES } from '@/modules/leave/paid-days';
import { showAlert, showToast } from '@/components/ui/Dialog';

const box = 'rounded-lg border border-line bg-surface px-3 py-2 text-ink';

export function LeaveForm({ employees }: { employees: { id: string; name: string }[] }) {
  const [saving, setSaving] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        setSaving(true);
        try {
          const result = await addLeave(new FormData(form));
          if (result?.error) await showAlert(result.error);
          else {
            form.reset();
            showToast('Leave saved');
          }
        } finally {
          setSaving(false);
        }
      }}
      className="grid gap-3 rounded-xl border border-line bg-card p-4 text-xs sm:grid-cols-4"
    >
      <label className="flex flex-col gap-1">
      Employee
      <select name="employeeId" required className={box}>
        <option value="">Select employee...</option>
        {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
      </select>
      </label>
      <label className="flex flex-col gap-1">
        Leave Type
        <input name="leaveType" list="leave-types" required placeholder="Choose or type your own" className={box} />
      </label>
      <datalist id="leave-types">{LEAVE_TYPES.map((t) => <option key={t} value={t} />)}</datalist>
      <label className="flex flex-col gap-1">
        First Day
        <input name="startDate" type="date" required className={box} />
      </label>
      <label className="flex flex-col gap-1">
        Last Day
        <input name="endDate" type="date" required className={box} />
      </label>
      <label className="flex items-center gap-2 sm:col-span-3">
        <input name="paid" type="checkbox" defaultChecked /> Paid by the company (maternity is recorded only)
      </label>
      <button disabled={saving} className="rounded-lg bg-accent px-4 py-2 font-medium text-accent-ink disabled:opacity-50">
        {saving ? 'Saving...' : 'Add Leave'}
      </button>
    </form>
  );
}
