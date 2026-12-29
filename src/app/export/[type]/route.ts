import { eq, getTableColumns, inArray } from 'drizzle-orm';
import {
  db, employees, dtrEntries, payrollRuns, payslips, employeeDeductions, employeeAllowances,
  leaveEntries, clientSites, siteRateCards, clientCompanies,
} from '@/modules/payroll/db';
import { requireRole } from '@/modules/payroll/auth/session';

function toCsv(rows: Record<string, unknown>[]) {
  if (!rows.length) return 'No records';
  const cell = (v: unknown) => {
    let s = v == null ? '' : v instanceof Date ? v.toLocaleString('sv-SE', { timeZone: 'Asia/Manila' })
      : typeof v === 'object' ? JSON.stringify(v) : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // stops spreadsheets running it as a formula
    return `"${s.replaceAll('"', '""')}"`;
  };
  const keys = Object.keys(rows[0]);
  return [keys, ...rows.map((r) => keys.map((k) => r[k]))].map((r) => r.map(cell).join(',')).join('\r\n');
}

const who = { employeeCode: employees.employeeCode, lastName: employees.lastName, firstName: employees.firstName };

const EXPORTS: Record<string, (orgId: string) => Promise<Record<string, unknown>[]>> = {
  employees: async (id) =>
    (await db.select().from(employees).where(eq(employees.organizationId, id)))
      .map(({ pinHash: _pin, ...rest }) => rest),
  'time-records': (id) =>
    db.select({ ...who, site: clientSites.siteName, ...getTableColumns(dtrEntries) }).from(dtrEntries)
      .innerJoin(employees, eq(dtrEntries.employeeId, employees.id))
      .innerJoin(clientSites, eq(dtrEntries.siteId, clientSites.id))
      .where(eq(dtrEntries.organizationId, id)),
  payslips: (id) =>
    db.select({ ...who, cutoffStart: payrollRuns.cutoffStart, cutoffEnd: payrollRuns.cutoffEnd, payDate: payrollRuns.payDate, ...getTableColumns(payslips) })
      .from(payslips)
      .innerJoin(payrollRuns, eq(payslips.payrollRunId, payrollRuns.id))
      .innerJoin(employees, eq(payslips.employeeId, employees.id))
      .where(eq(payrollRuns.organizationId, id)),
  deductions: (id) =>
    db.select({ ...who, ...getTableColumns(employeeDeductions) }).from(employeeDeductions)
      .innerJoin(employees, eq(employeeDeductions.employeeId, employees.id))
      .where(eq(employees.organizationId, id)),
  allowances: (id) =>
    db.select({ ...who, ...getTableColumns(employeeAllowances) }).from(employeeAllowances)
      .innerJoin(employees, eq(employeeAllowances.employeeId, employees.id))
      .where(eq(employees.organizationId, id)),
  leave: (id) =>
    db.select({ ...who, ...getTableColumns(leaveEntries) }).from(leaveEntries)
      .innerJoin(employees, eq(leaveEntries.employeeId, employees.id))
      .where(eq(leaveEntries.organizationId, id)),
  'sites-and-rates': (id) =>
    db.select({ company: clientCompanies.name, site: clientSites.siteName, ...getTableColumns(siteRateCards) }).from(siteRateCards)
      .innerJoin(clientSites, eq(siteRateCards.siteId, clientSites.id))
      .innerJoin(clientCompanies, eq(clientSites.companyId, clientCompanies.id))
      .where(inArray(siteRateCards.siteId, db.select({ id: clientSites.id }).from(clientSites).where(eq(clientSites.organizationId, id)))),
};

export async function GET(_request: Request, { params }: { params: Promise<{ type: string }> }) {
  const user = await requireRole(['ADMIN']);
  const { type } = await params;
  if (!Object.hasOwn(EXPORTS, type)) return new Response('Not found', { status: 404 });
  const csv = toCsv(await EXPORTS[type](user.organizationId));
  return new Response(`\uFEFF${csv}`, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="phpayroll-${type}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
