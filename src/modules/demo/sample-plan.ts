// Server only: fingerprints of seeded rows, and which of them are still untouched
import { and, eq, inArray, notExists } from 'drizzle-orm';
import { db, clientCompanies, clientSites, siteRateCards, employees, employeeDeductions, employeeAllowances, dtrEntries, leaveEntries, payrollRuns, payslips, type SampleData } from '@/modules/payroll/db';

export async function readWorkspace(orgId: string) {
  const [companies, sites, staff, dtrs, leaves] = await Promise.all([
    db.select().from(clientCompanies).where(eq(clientCompanies.organizationId, orgId)),
    db.select().from(clientSites).where(eq(clientSites.organizationId, orgId)),
    db.select().from(employees).where(eq(employees.organizationId, orgId)),
    db.select().from(dtrEntries).where(eq(dtrEntries.organizationId, orgId)),
    db.select().from(leaveEntries).where(eq(leaveEntries.organizationId, orgId)),
  ]);
  const siteIds = sites.map((s) => s.id);
  const staffIds = staff.map((e) => e.id);
  const rates = siteIds.length ? await db.select().from(siteRateCards).where(inArray(siteRateCards.siteId, siteIds)) : [];
  const deds = staffIds.length ? await db.select().from(employeeDeductions).where(inArray(employeeDeductions.employeeId, staffIds)) : [];
  const allows = staffIds.length ? await db.select().from(employeeAllowances).where(inArray(employeeAllowances.employeeId, staffIds)) : [];

  const ids = (rows: { id: string }[]) => rows.map((r) => r.id).sort().join();
  // PIN and balances change just by trying the app, so they are not treated as edits
  const print = {
    company: (c: (typeof companies)[number]) => JSON.stringify([c.name, c.address, c.tin]),
    site: (s: (typeof sites)[number]) => JSON.stringify([s.siteName, ids(rates.filter((r) => r.siteId === s.id))]),
    employee: (e: (typeof staff)[number]) => JSON.stringify([
      e.employeeCode, e.firstName, e.lastName, e.sssNo, e.philhealthNo, e.pagibigNo, e.tin,
      ids(deds.filter((d) => d.employeeId === e.id)), ids(allows.filter((a) => a.employeeId === e.id)),
    ]),
  };
  return { companies, sites, staff, dtrs, leaves, print };
}

/** Anything the user added or edited stays, along with the branches and staff it depends on. */
export async function removableSamples(orgId: string, sample: SampleData) {
  const w = await readWorkspace(orgId);
  const seededDtr = new Set(sample.dtrIds);
  const busy = new Set([...w.dtrs.filter((d) => !seededDtr.has(d.id)), ...w.leaves].map((r) => r.employeeId));
  const employeeIds = w.staff.filter((e) => sample.employees[e.id] === w.print.employee(e) && !busy.has(e.id)).map((e) => e.id);
  const gone = new Set(employeeIds);
  const usedSites = new Set(w.dtrs.filter((d) => !gone.has(d.employeeId)).map((d) => d.siteId));
  const siteIds = w.sites.filter((s) => sample.sites[s.id] === w.print.site(s) && !usedSites.has(s.id)).map((s) => s.id);
  const companyIds = w.companies
    .filter((c) => sample.companies[c.id] === w.print.company(c) && w.sites.every((s) => s.companyId !== c.id || siteIds.includes(s.id)))
    .map((c) => c.id);
  return { employeeIds, siteIds, companyIds };
}

export async function removeSamples(orgId: string, sample: SampleData) {
  const { employeeIds, siteIds, companyIds } = await removableSamples(orgId, sample);
  if (employeeIds.length) {
    await db.delete(dtrEntries).where(inArray(dtrEntries.employeeId, employeeIds));
    await db.delete(payslips).where(inArray(payslips.employeeId, employeeIds));
    await db.delete(payrollRuns).where(and(eq(payrollRuns.organizationId, orgId),
      notExists(db.select().from(payslips).where(eq(payslips.payrollRunId, payrollRuns.id)))));
    await db.delete(employees).where(inArray(employees.id, employeeIds));
  }
  if (siteIds.length) await db.delete(clientSites).where(inArray(clientSites.id, siteIds));
  if (companyIds.length) await db.delete(clientCompanies).where(inArray(clientCompanies.id, companyIds));
}

/** Deletes everything entered in the workspace. The account, settings and holidays stay. */
export async function emptyWorkspace(orgId: string) {
  await db.delete(dtrEntries).where(eq(dtrEntries.organizationId, orgId));
  await db.delete(payrollRuns).where(eq(payrollRuns.organizationId, orgId));
  await db.delete(leaveEntries).where(eq(leaveEntries.organizationId, orgId));
  await db.delete(employees).where(eq(employees.organizationId, orgId));
  await db.delete(clientSites).where(eq(clientSites.organizationId, orgId));
  await db.delete(clientCompanies).where(eq(clientCompanies.organizationId, orgId));
}
