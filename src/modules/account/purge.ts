// Server only (not a Server Action, so browsers cannot call it)
import { and, eq, lt } from 'drizzle-orm';
import { db, organizations, dtrEntries, payrollRuns, clientSites } from '@/modules/payroll/db';

/** Removes accounts whose 30-day hold has ended. Never blocks the caller. */
export async function purgeDueAccounts() {
  try {
    const due = await db.select({ id: organizations.id }).from(organizations)
      .where(lt(organizations.deleteAfter, new Date())).limit(5);
    for (const { id } of due) {
      // One transaction. Order matters: some links block deletion until their children are gone
      await db.batch([
        db.delete(dtrEntries).where(eq(dtrEntries.organizationId, id)),
        db.delete(payrollRuns).where(eq(payrollRuns.organizationId, id)),
        db.delete(clientSites).where(eq(clientSites.organizationId, id)),
        db.delete(organizations).where(and(eq(organizations.id, id), lt(organizations.deleteAfter, new Date()))),
      ]);
    }
  } catch (err) {
    console.error('Account purge failed:', err);
  }
}
