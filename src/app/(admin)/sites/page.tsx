import { desc, eq, inArray } from 'drizzle-orm';
import { db, clientCompanies, clientSites, siteRateCards, dtrEntries } from '@/modules/payroll/db';
import { getOrCreateDefaultOrg } from '@/modules/payroll/db/bootstrap';
import { hasClientBilling } from '@/modules/payroll/db/features';
import { requireRole } from '@/modules/payroll/auth/session';
import { SmoothCollapse } from '@/components/ui/SmoothCollapse';
import { ConfirmButton } from '@/components/ui/ConfirmButton';
import { deleteClientCompany, deleteClientSite } from '@/modules/payroll/actions/sites';
import { AddCompanyForm, AddSiteForm, UpdateRateForm } from '@/components/sites/SiteForms';

export default async function SitesPage() {
  await requireRole(['ADMIN', 'ACCOUNTANT']);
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
    .where(
      inArray(
        siteRateCards.siteId,
        db.select({ id: clientSites.id }).from(clientSites).where(eq(clientSites.organizationId, org.id))
      )
    )
    .orderBy(desc(siteRateCards.effectiveDate));

  const usedRows = await db
    .selectDistinct({ siteId: dtrEntries.siteId })
    .from(dtrEntries)
    .where(eq(dtrEntries.organizationId, org.id));
  const usedSites = new Set(usedRows.map((r) => r.siteId));

  const isAgency = hasClientBilling(org);

  return (
    <main className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">{isAgency ? 'Client Sites & Rate Cards' : 'Branches & Rate Cards'}</h1>
        <p className="text-sm text-ink-muted">
          Assign daily rates per {isAgency ? 'client post' : 'branch'} with effective dates
        </p>
      </header>

      {/* Add Client Company */}
      {isAgency && (
        <section className="rounded-xl border border-line bg-card p-4 shadow-xs">
          <h2 className="mb-3 text-sm font-semibold">1. Register Client Company</h2>
          <AddCompanyForm />
          {companies.length > 0 && (
            <ul className="mt-3 divide-y divide-line rounded-lg border border-line text-sm">
              {companies.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span>{c.name}</span>
                  {sites.some((s) => s.companyId === c.id) ? (
                    <span className="text-xs text-ink-muted">Has posts</span>
                  ) : (
                    <form action={deleteClientCompany}>
                      <input type="hidden" name="companyId" value={c.id} />
                      <ConfirmButton message={`Delete ${c.name}?`} confirmLabel="Delete" className="text-[10px] font-light text-red-600">
                        Delete
                      </ConfirmButton>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Add Site & Initial Rate Card */}
      <section className="rounded-xl border border-line bg-card p-4 shadow-xs">
        <h2 className="mb-3 text-sm font-semibold">{isAgency ? '2. Add Client Site / Post & Initial Rate' : 'Add Branch & Initial Rate'}</h2>
        {isAgency && companies.length === 0 ? (
          <p className="text-xs text-ink-muted">Add a client company above first before creating sites.</p>
        ) : (
          <AddSiteForm companies={companies} isBusiness={!isAgency} />
        )}
      </section>

      {/* Active Sites & Rate History */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold">{isAgency ? 'Active Client Posts' : 'Branches'} ({sites.length})</h2>
        {sites.map((site) => {
          const company = companies.find((c) => c.id === site.companyId);
          const siteRates = rates.filter((r) => r.siteId === site.id);
          const activeRate = siteRates[0];

          return (
            <SmoothCollapse
              key={site.id}
              defaultOpen
              title={isAgency ? `${site.siteName} (${company?.name ?? 'Client'})` : site.siteName}
              subtitle={`${site.requiredStaffPerShift} staff/shift${
                isAgency ? ` • ${site.requiresReliever ? '24/7 Post (Reliever Required)' : 'Fixed Store Hours'}` : ''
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
                {!usedSites.has(site.id) && (
                  <form action={deleteClientSite}>
                    <input type="hidden" name="siteId" value={site.id} />
                    <ConfirmButton message={`Delete ${site.siteName}?`} confirmLabel="Delete" className="text-[10px] font-light text-red-600">
                      Delete {isAgency ? 'post' : 'branch'}
                    </ConfirmButton>
                  </form>
                )}
              </div>
            </SmoothCollapse>
          );
        })}
      </section>
    </main>
  );
}
