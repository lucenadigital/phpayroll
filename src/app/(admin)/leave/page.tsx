import { desc, eq } from 'drizzle-orm';
import { db, employees, leaveEntries } from '@/modules/payroll/db';
import { requireRole } from '@/modules/payroll/auth/session';
import { deleteLeave } from '@/modules/leave/actions';
import { ConfirmButton } from '@/components/ui/ConfirmButton';
import { LeaveForm } from './LeaveForm';

export default async function LeavePage() {
  const user = await requireRole(['ADMIN', 'ACCOUNTANT']);
  const [roster, entries] = await Promise.all([
    db.select().from(employees).where(eq(employees.organizationId, user.organizationId)),
    db.select().from(leaveEntries).where(eq(leaveEntries.organizationId, user.organizationId)).orderBy(desc(leaveEntries.startDate)),
  ]);
  const name = (id: string) => {
    const e = roster.find((r) => r.id === id);
    return e ? `${e.lastName}, ${e.firstName}` : '';
  };

  return (
    <main className="space-y-5">
      <h1 className="text-2xl font-bold">Leave</h1>
      <LeaveForm employees={roster.filter((e) => e.isActive).map((e) => ({ id: e.id, name: name(e.id) }))} />
      <section className="divide-y divide-line rounded-xl border border-line bg-card text-xs">
        {entries.length === 0 && <p className="p-4 text-ink-muted">No leave recorded yet.</p>}
        {entries.map((l) => (
          <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <span>
              <strong>{name(l.employeeId)}</strong> • {l.leaveType} • {l.startDate} to {l.endDate} • {l.paid ? 'Paid' : 'Not paid here'}
            </span>
            <form action={deleteLeave.bind(null, l.id)}>
              <ConfirmButton message={`Delete the ${l.leaveType} leave of ${name(l.employeeId)}?`} className="text-rose-600 hover:underline">
                Delete
              </ConfirmButton>
            </form>
          </div>
        ))}
      </section>
    </main>
  );
}
