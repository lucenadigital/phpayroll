import { ConfirmButton } from '@/components/ui/ConfirmButton';
import { desc, eq } from 'drizzle-orm';
import { db, employees, clientSites, dtrEntries } from '@/modules/payroll/db';
import { getOrCreateDefaultOrg } from '@/modules/payroll/db/bootstrap';
import { requireRole } from '@/modules/payroll/auth/session';
import { decideOvertime } from '@/modules/payroll/actions/dtr';
import { AddDtrForm } from '@/components/dtr/DtrForm';
import { DtrLogTabs } from '@/components/dtr/DtrLogTabs';

function fmtManila(d: Date) {
  return new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function toManilaDateKey(d: Date) {
  return new Date(d.getTime() + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

export default async function DtrPage() {
  const user = await requireRole(['ADMIN', 'ACCOUNTANT', 'TIMEKEEPER']);
  const org = await getOrCreateDefaultOrg();

  const [roster, sites, entries] = await Promise.all([
    db.select().from(employees).where(eq(employees.organizationId, org.id)),
    db.select().from(clientSites).where(eq(clientSites.organizationId, org.id)),
    db.select().from(dtrEntries).where(eq(dtrEntries.organizationId, org.id)).orderBy(desc(dtrEntries.shiftStart)),
  ]);

  // Former employees stay selectable for 31 days so their last cutoff can be encoded
  const recent = new Date(Date.now() - 31 * 86_400_000).toISOString().slice(0, 10);
  const selectable = roster.filter((e) => !e.separatedOn || e.separatedOn >= recent);

  const rows = entries.map((row) => {
    const emp = roster.find((e) => e.id === row.employeeId);
    const site = sites.find((s) => s.id === row.siteId);
    return {
      id: row.id,
      employeeName: emp ? `${emp.lastName}, ${emp.firstName}` : 'Unknown',
      siteId: row.siteId,
      siteName: site?.siteName ?? 'Unknown',
      shiftWindowLabel: `${fmtManila(row.shiftStart)} → ${fmtManila(row.shiftEnd)}${row.breakMinutes ? ` (${row.breakMinutes}m break)` : ''}`,
      dateKey: toManilaDateKey(row.shiftStart),
      isRestDay: row.isRestDay,
      appliedDailyRate: row.appliedDailyRate,
      status: row.status,
    };
  });

  const otQueue = entries.filter((e) => e.otStatus !== 'APPROVED');

  return (
    <main className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Daily Time Records (DTR)</h1>
        <p className="text-sm text-ink-muted">
          Log shifts per assigned site—rates snapshot automatically from the active Site Rate Card
        </p>
      </header>

      {otQueue.length > 0 && (
        <section className="space-y-2 rounded-xl border border-line bg-card p-4 text-xs">
          <h2 className="text-sm font-semibold">Overtime not approved ({otQueue.length})</h2>
          {otQueue.map((e) => {
            const row = rows[entries.indexOf(e)];
            return (
              <div key={e.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>{row.employeeName}: {row.shiftWindowLabel} [{e.otStatus}]</span>
                {user.role !== 'TIMEKEEPER' && (
                  <span className="flex gap-2">
                    <form action={decideOvertime.bind(null, e.id, 'APPROVED')}>
                      <button className="rounded border border-line px-2 py-1 font-medium">Approve</button>
                    </form>
                    <form action={decideOvertime.bind(null, e.id, 'REJECTED')}>
                      <ConfirmButton message={`Reject the overtime of ${row.employeeName}?`} confirmLabel="Reject" className="rounded border border-line px-2 py-1 text-red-600">Reject</ConfirmButton>
                    </form>
                  </span>
                )}
              </div>
            );
          })}
        </section>
      )}

      <section className="rounded-xl border border-line bg-card p-4 shadow-xs">
        <h2 className="mb-3 text-sm font-semibold">Encode Work Shift</h2>
        {roster.length === 0 || sites.length === 0 ? (
          <p className="text-xs text-ink-muted">
            Make sure you have at least 1 Employee and 1 Site registered before logging DTRs.
          </p>
        ) : (
          <AddDtrForm isBusiness={org.businessType === 'BUSINESS'} employees={selectable} sites={sites} />
        )}
      </section>

      <DtrLogTabs entries={rows} sites={sites} />
    </main>
  );
}
