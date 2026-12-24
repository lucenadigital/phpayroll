'use client';

import { useState } from 'react';
import { updateEmployee } from '@/modules/payroll/actions/employees';
import { showAlert, showToast } from '@/components/ui/Dialog';

interface Props {
  emp: {
    id: string; employeeCode: string; firstName: string; lastName: string;
    sssNo: string | null; philhealthNo: string | null; pagibigNo: string | null; tin: string | null;
    dateHired: string | null; employmentStatus: string; separatedOn: string | null; restDays: string;
  };
}

const FIELDS = [
  ['employeeCode', 'ID Code'], ['lastName', 'Last Name'], ['firstName', 'First Name'],
  ['sssNo', 'SSS No.'], ['philhealthNo', 'PhilHealth No.'], ['pagibigNo', 'Pag-IBIG No.'], ['tin', 'TIN'],
] as const;

const box = 'mt-1 w-full rounded-lg border border-line bg-card px-3 py-2 text-ink';

export function EditEmployeeForm({ emp }: Props) {
  const [saving, setSaving] = useState(false);

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        setSaving(true);
        try {
          const result = await updateEmployee(data);
          if (result?.error) await showAlert(result.error);
          else showToast('Employee updated');
        } finally {
          setSaving(false);
        }
      }}
      className="grid grid-cols-1 gap-3 rounded-lg border border-line bg-surface/40 p-3 text-ink-muted sm:grid-cols-4"
    >
      <p className="font-semibold text-ink sm:col-span-4">Employee Details</p>
      <input type="hidden" name="id" value={emp.id} />
      {FIELDS.map(([name, label]) => (
        <label key={name}>
          {label}
          <input name={name} defaultValue={emp[name] ?? ''} required={name.endsWith('Name') || name === 'employeeCode'} className={box} />
        </label>
      ))}
      <label>
        Date Hired
        <input name="dateHired" type="date" defaultValue={emp.dateHired ?? ''} className={box} />
      </label>
      <label>
        Status
        <select name="employmentStatus" defaultValue={emp.employmentStatus} className={box}>
          <option value="ACTIVE">Active</option>
          <option value="RESIGNED">Resigned</option>
          <option value="TERMINATED">Terminated</option>
          <option value="CONTRACT_ENDED">Contract ended</option>
        </select>
      </label>
      <label>
        Last Working Day
        <input name="separatedOn" type="date" defaultValue={emp.separatedOn ?? ''} className={box} />
      </label>
      <fieldset className="flex flex-wrap items-center gap-3 sm:col-span-3">
        <legend className="mb-1">Rest Days</legend>
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day, i) => (
          <label key={day} className="flex items-center gap-1">
            <input type="checkbox" name="restDays" value={i} defaultChecked={emp.restDays.split(',').includes(String(i))} />
            {day}
          </label>
        ))}
      </fieldset>
      <button type="submit" disabled={saving} className="self-end rounded-lg bg-accent px-4 py-2 font-medium text-accent-ink disabled:opacity-50">
        {saving ? 'Saving...' : 'Save Changes'}
      </button>
    </form>
  );
}
