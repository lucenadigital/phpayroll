'use client';

import { showAlert, showToast } from '@/components/ui/Dialog';
import { useRef, useState } from 'react';
import {
  createEmployee,
  addEmployeeDeduction,
  addEmployeeAllowance,
} from '@/modules/payroll/actions/employees';

const ALLOWANCE_PRESETS = [
  { label: 'Load Allowance', defaultFreq: 'PER_CUTOFF' as const },
  { label: 'Gas Allowance', defaultFreq: 'PER_CUTOFF' as const },
  { label: 'Meal Allowance', defaultFreq: 'PER_SHIFT' as const },
  { label: 'Transpo Allowance', defaultFreq: 'PER_SHIFT' as const },
];

export function AddEmployeeForm() {
  const ref = useRef<HTMLFormElement>(null);

  return (
    <form
      ref={ref}
      action={async (fd) => {
        const result = await createEmployee(fd);
        if (result?.error) {
          await showAlert(result.error);
          return;
        }
        ref.current?.reset();
        showToast('Employee added');
      }}
      className="grid grid-cols-1 gap-3 sm:grid-cols-6"
    >
      <input
        name="employeeCode"
        required
        placeholder="ID Code (e.g., SG-001)"
        className="rounded-lg border border-line bg-surface px-3 py-2 text-xs"
      />
      <input
        name="lastName"
        required
        placeholder="Last Name"
        className="rounded-lg border border-line bg-surface px-3 py-2 text-xs sm:col-span-2"
      />
      <input
        name="firstName"
        required
        placeholder="First Name"
        className="rounded-lg border border-line bg-surface px-3 py-2 text-xs sm:col-span-2"
      />
      <button
        type="submit"
        className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white transition hover:bg-accent-hover"
      >
        + Add Employee / Staff
      </button>

      <input
        name="sssNo"
        placeholder="SSS No. (Optional)"
        className="rounded-lg border border-line bg-surface px-3 py-2 text-xs sm:col-span-2"
      />
      <input
        name="philhealthNo"
        placeholder="PhilHealth No. (Optional)"
        className="rounded-lg border border-line bg-surface px-3 py-2 text-xs sm:col-span-2"
      />
      <input
        name="pagibigNo"
        placeholder="Pag-IBIG No. (Optional)"
        className="rounded-lg border border-line bg-surface px-3 py-2 text-xs sm:col-span-2"
      />
    </form>
  );
}

export function AddAllowanceForm({ employeeId }: { employeeId: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const [label, setLabel] = useState('');
  const [frequency, setFrequency] = useState<'PER_CUTOFF' | 'PER_SHIFT'>('PER_CUTOFF');

  return (
    <form
      ref={ref}
      action={async (fd) => {
        await addEmployeeAllowance(fd);
        ref.current?.reset();
        setLabel('');
        setFrequency('PER_CUTOFF');
      }}
      className="mt-2.5 space-y-2 border-t border-line pt-2.5 text-xs"
    >
      <input type="hidden" name="employeeId" value={employeeId} />

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] text-ink-muted">Quick Presets:</span>
        {ALLOWANCE_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => {
              setLabel(preset.label);
              setFrequency(preset.defaultFreq);
            }}
            className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition ${
              label === preset.label
                ? 'border-accent bg-accent/10 text-accent'
                : 'border-line bg-surface text-ink-muted hover:text-ink'
            }`}
          >
            + {preset.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          name="label"
          required
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Allowance Name (e.g., Load Allowance)"
          className="w-48 rounded-lg border border-line bg-surface px-2.5 py-1.5"
        />

        <input
          name="amount"
          required
          type="number"
          step="0.01"
          min="0.01"
          placeholder="Amount (₱)"
          className="w-32 rounded-lg border border-line bg-surface px-2.5 py-1.5"
        />

        <select
          name="frequency"
          value={frequency}
          onChange={(e) => setFrequency(e.target.value as 'PER_CUTOFF' | 'PER_SHIFT')}
          className="rounded-lg border border-line bg-surface px-2.5 py-1.5"
        >
          <option value="PER_CUTOFF">Fixed per Cutoff</option>
          <option value="PER_SHIFT">Per Shift Worked</option>
        </select>

        <button
          type="submit"
          className="rounded-lg bg-emerald-600 px-3 py-1.5 font-medium text-white transition hover:bg-emerald-700"
        >
          + Add Allowance
        </button>
      </div>
    </form>
  );
}

export function AddDeductionForm({ employeeId }: { employeeId: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const [type, setType] = useState<'ONE_TIME' | 'INSTALLMENT'>('ONE_TIME');

  return (
    <form
      ref={ref}
      action={async (fd) => {
        await addEmployeeDeduction(fd);
        ref.current?.reset();
        setType('ONE_TIME');
      }}
      className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-line pt-2.5 text-xs"
    >
      <input type="hidden" name="employeeId" value={employeeId} />

      <select
        name="deductionType"
        value={type}
        onChange={(e) => setType(e.target.value as 'ONE_TIME' | 'INSTALLMENT')}
        className="rounded-lg border border-line bg-surface px-2.5 py-1.5"
      >
        <option value="ONE_TIME">One-Time (Vale / Cash Advance)</option>
        <option value="INSTALLMENT">Installment (Uniform / Bond)</option>
      </select>

      <input
        name="label"
        required
        placeholder={type === 'ONE_TIME' ? 'e.g., Vale Dec 20' : 'e.g., Uniform Set'}
        className="w-40 rounded-lg border border-line bg-surface px-2.5 py-1.5"
      />

      <input
        name="amountPerCutoff"
        required
        type="number"
        step="0.01"
        placeholder="Per Cutoff (₱)"
        className="w-32 rounded-lg border border-line bg-surface px-2.5 py-1.5"
      />

      {type === 'INSTALLMENT' && (
        <input
          name="totalBalance"
          required
          type="number"
          step="0.01"
          placeholder="Total Balance (₱)"
          className="w-32 rounded-lg border border-line bg-surface px-2.5 py-1.5"
        />
      )}

      <button
        type="submit"
        className="rounded-lg border border-line bg-surface px-3 py-1.5 font-medium hover:opacity-80"
      >
        + Add Deduction
      </button>
    </form>
  );
}
