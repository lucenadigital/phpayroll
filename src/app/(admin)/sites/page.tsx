import { desc, eq } from 'drizzle-orm';
import { db, clientCompanies, clientSites, siteRateCards } from '@/modules/payroll/db';
import { getOrCreateDefaultOrg } from '@/modules/payroll/db/bootstrap';
import { SmoothCollapse } from '@/components/ui/SmoothCollapse';
import { AddCompanyForm, AddSiteForm, UpdateRateForm } from '@/components/sites/SiteForms';

export default async function SitesPage() {
  const org = await getOrCreateDefaultOrg();

  const companies = await db
    .select()
    .from(clientCompanies)
    .where(eq(clientCompanies.organizationId, org.id));

  const sites = await db
    .select()
    .from(clientSites)
    .where(eq(clientSites.organizationId, org.id));

  const rates = await db
    .select()
    .from(siteRateCards)
    .orderBy(desc(siteRateCards.effectiveDate));

  return (
    <main className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Client Sites & Rate Cards</h1>
        <p className="text-sm text-ink-muted">
          Assign distinct daily rates per client post (e.g., Store A vs. Store B) with effective dates
        </p>
      </header>

      {/* Add Client Company */}
      <section className="rounded-xl border border-line bg-card p-4 shadow-xs">
        <h2 className="mb-3 text-sm font-semibold">1. Register Client Company</h2>
        <AddCompanyForm />
      </section>

      {/* Add Site & Initial Rate Card */}
      <section className="rounded-xl border border-line bg-card p-4 shadow-xs">
        <h2 className="mb-3 text-sm font-semibold">2. Add Client Site / Post & Initial Rate</h2>
        {companies.length === 0 ? (
          <p className="text-xs text-ink-muted">Add a client company above first before creating sites.</p>
        ) : (
          <AddSiteForm companies={companies} />
        )}
      </section>

      {/* Active Sites & Rate History */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Active Client Posts ({sites.length})</h2>
        {sites.map((site) => {
          const company = companies.find((c) => c.id === site.companyId);
          const siteRates = rates.filter((r) => r.siteId === site.id);
          const activeRate = siteRates[0];

          return (
            <SmoothCollapse
              key={site.id}
              defaultOpen
              title={`${site.siteName} (${company?.name ?? 'Client'})`}
              subtitle={`${site.requiredStaffPerShift} staff/shift • ${
                site.requiresReliever ? '24/7 Post (Reliever Required)' : 'Fixed Store Hours'
              }`}
              badge={
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                  ₱{activeRate?.dailyRate ?? '0.00'} / day
                </span>
              }
            >
              <div className="space-y-2 text-xs">
                <p className="font-semibold text-ink-muted">Rate Card History (Effective Dates):</p>
                <div className="divide-y divide-line rounded-lg border border-line">
                  {siteRates.map((r) => (
                    <div key={r.id} className="flex items-center justify-between px-3 py-2">
                      <span>Effective: <strong>{r.effectiveDate}</strong></span>
                      <span>
                        ₱{r.dailyRate}/day {r.isMinimumWage ? '(MWE Tax-Exempt)' : '(Taxable)'}
                      </span>
                    </div>
                  ))}
                </div>
                <UpdateRateForm siteId={site.id} />
              </div>
            </SmoothCollapse>
          );
        })}
      </section>
    </main>
  );
}
