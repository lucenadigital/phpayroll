'use client';

import { useRef, useState } from 'react';
import { createEmployee, addEmployeeDeduction } from '@/modules/payroll/actions/employees';

export function AddEmployeeForm() {
  const ref = useRef<HTMLFormElement>(null);

  return (
    <form
      ref={ref}
      action={async (fd) => {
        await createEmployee(fd);
        ref.current?.reset();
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
        className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-slate-800"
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
      className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3 text-xs"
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
