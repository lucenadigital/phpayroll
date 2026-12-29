'use client';

import { useActionState, useState } from 'react';
import { cancelAccountDeletion, requestAccountDeletion } from '@/modules/account/actions';

const FILES = [
  ['employees', 'Employees'], ['time-records', 'Time records'], ['payslips', 'Payslips'],
  ['deductions', 'Deductions'], ['allowances', 'Allowances'], ['leave', 'Leave'], ['sites-and-rates', 'Sites and rates'],
];

export function DeleteAccountCard({ company, deleteOn }: { company: string; deleteOn: string | null }) {
  const [error, action, pending] = useActionState(requestAccountDeletion, '');
  const [fields, setFields] = useState({ company: '', password: '' });
  const field = 'w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm';

  return (
    <div className="space-y-4">
      <section className="space-y-2 rounded-xl border border-line bg-card p-4">
        <h2 className="text-sm font-semibold">Download your records</h2>
        <p className="text-xs text-ink-muted">Employers must keep payroll records for years. Save a copy before deleting.</p>
        <div className="flex flex-wrap gap-2">
          {FILES.map(([type, label]) => (
            <a key={type} href={`/export/${type}`} download className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold">
              {label} (CSV)
            </a>
          ))}
        </div>
      </section>

      <section className="space-y-3 rounded-xl border border-red-500/40 bg-card p-4">
        <h2 className="text-sm font-semibold">Delete account</h2>
        {deleteOn ? (
          <form action={cancelAccountDeletion} className="space-y-2">
            <p className="text-sm">This account will be deleted on <strong>{deleteOn}</strong>.</p>
            <button className="rounded-lg bg-accent px-4 py-2 text-sm font-bold text-accent-ink">Cancel deletion</button>
          </form>
        ) : (
          <form action={action} className="max-w-sm space-y-2">
            <p className="text-xs text-ink-muted">
              Deletes the company, all staff logins and all records after 30 days. You can cancel before then.
              Sync any paired devices first.
            </p>
            <input name="company" required placeholder={`Type: ${company}`} aria-label="Company name" className={field}
              value={fields.company} onChange={(e) => setFields({ ...fields, company: e.target.value })} />
            <input name="password" type="password" required autoComplete="current-password" placeholder="Your password" aria-label="Your password"
              className={field} value={fields.password} onChange={(e) => setFields({ ...fields, password: e.target.value })} />
            {error && <p role="alert" className="text-sm text-red-600 dark:text-red-300">{error}</p>}
            <button disabled={pending} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-60">
              {pending ? 'Please wait...' : 'Delete my account'}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
