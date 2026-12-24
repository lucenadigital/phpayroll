'use client';

import { useRef, useState, useTransition } from 'react';
import { UserPlus, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { createStaffUserAction } from '@/modules/payroll/actions/auth';
import type { AppRole } from '@/modules/payroll/auth/session';
import { UserTableRow } from './UserTableRow';

export interface WorkspaceUserItem {
  id: string;
  fullName: string;
  email: string;
  role: AppRole;
  isActive: boolean;
  linkedEmployeeId?: string | null;
  linkedEmployeeName?: string | null;
}

export interface UnlinkedEmployeeItem {
  id: string;
  employeeCode: string;
  fullName: string;
}

export function UserManager({
  users,
  unlinkedEmployees,
}: {
  users: WorkspaceUserItem[];
  unlinkedEmployees: UnlinkedEmployeeItem[];
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [isPending, startTransition] = useTransition();
  const [selectedRole, setSelectedRole] = useState<AppRole>('EMPLOYEE');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFeedback(null);
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      try {
        const result = await createStaffUserAction(formData);
        if (result?.error) {
          setFeedback({ type: 'err', text: result.error });
          return;
        }
        formRef.current?.reset();
        setSelectedRole('EMPLOYEE');
        setFeedback({ type: 'ok', text: 'User account created successfully.' });
      } catch (err) {
        setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed to create user.' });
      }
    });
  }

  return (
    <section className="rounded-xl border border-line bg-card p-5">
      <div className="mb-4">
        <h2 className="text-base font-semibold text-ink">Staff & Employee Accounts</h2>
        <p className="text-xs text-ink-muted">
          Create or edit logins for Accountants, Timekeepers, or Employees to access their self-service Pay Slip portal.
        </p>
      </div>

      <form ref={formRef} onSubmit={handleCreate} autoComplete="off" className="grid gap-3 border-b border-line pb-5 sm:grid-cols-2 lg:grid-cols-5">
        <input name="fullName" type="text" required minLength={2} autoComplete="off" placeholder="Full Name" className="rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink outline-none focus:border-accent" />
        <input name="email" type="email" required autoComplete="off" readOnly onFocus={(e) => e.currentTarget.removeAttribute('readonly')} placeholder="Email Address" className="rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink outline-none focus:border-accent" />
        <input name="password" type="password" required minLength={10} autoComplete="new-password" readOnly onFocus={(e) => e.currentTarget.removeAttribute('readonly')} placeholder="Temp Password (10+ chars)" className="rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink outline-none focus:border-accent" />
        <select name="role" value={selectedRole} onChange={(e) => setSelectedRole(e.target.value as AppRole)} className="rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink outline-none focus:border-accent">
          <option value="EMPLOYEE">EMPLOYEE (Portal Only)</option>
          <option value="TIMEKEEPER">TIMEKEEPER (DTR Only)</option>
          <option value="ACCOUNTANT">ACCOUNTANT (Payroll & DTR)</option>
          <option value="ADMIN">ADMIN (Full Access)</option>
        </select>

        {selectedRole === 'EMPLOYEE' ? (
          <select name="employeeId" defaultValue="" className="rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink outline-none focus:border-accent">
            <option value="">-- Link Employee Roster (Optional) --</option>
            {unlinkedEmployees.map((emp) => (
              <option key={emp.id} value={emp.id}>{emp.employeeCode} · {emp.fullName}</option>
            ))}
          </select>
        ) : (
          <input type="hidden" name="employeeId" value="" />
        )}

        <div className="flex items-center justify-between gap-3 sm:col-span-2 lg:col-span-5">
          {feedback ? (
            <span className={`inline-flex items-center gap-1.5 text-xs ${feedback.type === 'ok' ? 'text-emerald-600' : 'text-red-600'}`}>
              {feedback.type === 'ok' ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
              {feedback.text}
            </span>
          ) : <span />}
          <button type="submit" disabled={isPending} className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-ink transition hover:opacity-95 disabled:opacity-60">
            {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserPlus className="h-3.5 w-3.5" />}
            Create Account
          </button>
        </div>
      </form>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-line text-[11px] uppercase text-ink-muted">
              <th className="py-2 pr-3">Name</th>
              <th className="py-2 pr-3">Email</th>
              <th className="py-2 pr-3">Role</th>
              <th className="py-2 pr-3">Roster Link</th>
              <th className="py-2 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {users.map((u) => (
              <UserTableRow
                key={u.id}
                user={u}
                unlinkedEmployees={unlinkedEmployees}
                isPending={isPending}
                startTransition={startTransition}
                onFeedback={setFeedback}
              />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
