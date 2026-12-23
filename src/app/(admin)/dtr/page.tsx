import { desc, eq } from 'drizzle-orm';
import { db, employees, clientSites, dtrEntries } from '@/modules/payroll/db';
import { getOrCreateDefaultOrg } from '@/modules/payroll/db/bootstrap';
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
  const org = await getOrCreateDefaultOrg();

  const [roster, sites, entries] = await Promise.all([
    db.select().from(employees).where(eq(employees.organizationId, org.id)),
    db.select().from(clientSites).where(eq(clientSites.organizationId, org.id)),
    db.select().from(dtrEntries).where(eq(dtrEntries.organizationId, org.id)).orderBy(desc(dtrEntries.shiftStart)),
  ]);

  const rows = entries.map((row) => {
    const emp = roster.find((e) => e.id === row.employeeId);
    const site = sites.find((s) => s.id === row.siteId);
    return {
      id: row.id,
      employeeName: emp ? `${emp.lastName}, ${emp.firstName}` : 'Unknown',
      siteId: row.siteId,
      siteName: site?.siteName ?? 'Unknown',
      shiftWindowLabel: `${fmtManila(row.shiftStart)} → ${fmtManila(row.shiftEnd)}`,
      dateKey: toManilaDateKey(row.shiftStart),
      isRestDay: row.isRestDay,
      appliedDailyRate: row.appliedDailyRate,
      status: row.status,
    };
  });

  return (
    <main className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Daily Time Records (DTR)</h1>
        <p className="text-sm text-ink-muted">
          Log shifts per assigned site—rates snapshot automatically from the active Site Rate Card
        </p>
      </header>

      <section className="rounded-xl border border-line bg-card p-4 shadow-xs">
        <h2 className="mb-3 text-sm font-semibold">Encode Work Shift</h2>
        {roster.length === 0 || sites.length === 0 ? (
          <p className="text-xs text-ink-muted">
            Make sure you have at least 1 Employee and 1 Site registered before logging DTRs.
          </p>
        ) : (
          <AddDtrForm employees={roster} sites={sites} />
        )}
      </section>

      <DtrLogTabs entries={rows} sites={sites} />
    </main>
  );
}
