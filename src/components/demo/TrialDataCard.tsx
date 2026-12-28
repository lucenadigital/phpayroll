import { eq } from 'drizzle-orm';
import { db, organizations } from '@/modules/payroll/db';
import { removableSamples } from '@/modules/demo/sample-plan';
import { clearSampleData } from '@/modules/demo/trial-actions';
import { ConfirmButton } from '@/components/ui/ConfirmButton';

export async function TrialDataCard({ orgId }: { orgId: string }) {
  const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId));
  if (!org?.isTrial || !org.sampleData) return null;
  const { employeeIds, siteIds } = await removableSamples(org.id, org.sampleData);
  if (employeeIds.length + siteIds.length === 0) {
    return <p className="rounded-xl border border-line bg-card p-5 text-sm text-ink-muted">No sample data left to remove.</p>;
  }
  const summary = `${employeeIds.length} sample employee(s) and ${siteIds.length} sample branch(es)`;

  return (
    <section className="space-y-3 rounded-2xl border border-line bg-card p-5">
      <h2 className="font-bold">Sample data</h2>
      <p className="text-sm text-ink-muted">Removes {summary}, with their DTR and payslips. What you added or edited stays.</p>
      <form action={clearSampleData} className="flex flex-wrap gap-2">
        <input name="confirm" required pattern="CLEAR" autoComplete="off" placeholder="Type CLEAR"
          className="rounded-lg border border-line bg-surface px-3 py-2 text-sm" />
        <ConfirmButton message={`Remove ${summary}? This cannot be undone.`} confirmLabel="Remove samples"
          className="rounded-lg border border-line px-3 py-2 text-sm font-semibold">
          Clear sample data
        </ConfirmButton>
      </form>
    </section>
  );
}
