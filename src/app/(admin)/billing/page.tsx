import { Suspense } from 'react';
import { and, eq, gte, lte, inArray } from 'drizzle-orm';
import { db } from '@/modules/payroll/db';
import {
  clientCompanies,
  clientSites,
  dtrEntries,
  employees,
  holidayCalendar,
} from '@/modules/payroll/db/schema';
import { getOrCreateDefaultOrg } from '@/modules/payroll/db/bootstrap';
import { hasClientBilling } from '@/modules/payroll/db/features';
import { requireRole } from '@/modules/payroll/auth/session';
import { generateClientSoa, BillingDtrInput } from '@/modules/payroll/engine/billing';
import { HolidayType } from '@/modules/payroll/engine/types';
import { SoaPrint } from '@/components/billing/SoaPrint';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';

interface PageProps {
  searchParams: Promise<{
    clientId?: string;
    siteId?: string;
    start?: string;
    end?: string;
    billingDate?: string;
  }>;
}

function defaultCutoffDates() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const day = now.getDate();
  if (day <= 15) {
    return { start: `${y}-${m}-01`, end: `${y}-${m}-15`, billing: `${y}-${m}-16` };
  }
  const lastDay = new Date(y, now.getMonth() + 1, 0).getDate();
  return {
    start: `${y}-${m}-16`,
    end: `${y}-${m}-${String(lastDay).padStart(2, '0')}`,
    billing: `${y}-${m}-${String(lastDay).padStart(2, '0')}`,
  };
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

async function BillingContent({ searchParams }: PageProps) {

  await connection();
  const [, org, params] = await Promise.all([
    requireRole(['ADMIN', 'ACCOUNTANT']),
    getOrCreateDefaultOrg(),
    searchParams,
  ]);

  if (!hasClientBilling(org)) redirect('/payroll');

  const defaults = defaultCutoffDates();
  const cutoffStart = params.start || defaults.start;
  const cutoffEnd = params.end || defaults.end;
  const billingDate = params.billingDate || defaults.billing;

  const clients = await db
    .select()
    .from(clientCompanies)
    .where(eq(clientCompanies.organizationId, org.id));

  const selectedClient =
    clients.find((c) => c.id === params.clientId) ?? clients[0] ?? null;

  const sitesForClient = selectedClient
    ? await db
        .select()
        .from(clientSites)
        .where(eq(clientSites.companyId, selectedClient.id))
    : [];

  const activeSites = params.siteId
    ? sitesForClient.filter((s) => s.id === params.siteId)
    : sitesForClient;
  const activeSiteIds = activeSites.map((s) => s.id);

  const rawRows =
    selectedClient && activeSiteIds.length > 0
      ? await db
          .select({
            dtr: dtrEntries,
            emp: employees,
            site: clientSites,
          })
          .from(dtrEntries)
          .innerJoin(employees, eq(dtrEntries.employeeId, employees.id))
          .innerJoin(clientSites, eq(dtrEntries.siteId, clientSites.id))
          .where(
            and(
              eq(dtrEntries.organizationId, org.id),
              eq(dtrEntries.status, 'APPROVED'),
              inArray(dtrEntries.siteId, activeSiteIds),
              gte(dtrEntries.shiftStart, new Date(`${cutoffStart}T00:00:00+08:00`)),
              lte(dtrEntries.shiftStart, new Date(`${cutoffEnd}T23:59:59+08:00`))
            )
          )
      : [];

  const holidayRows = await db
    .select()
    .from(holidayCalendar)
    .where(eq(holidayCalendar.organizationId, org.id));

  const holidayMap: Record<string, HolidayType> = {};
  for (const h of holidayRows) {
    holidayMap[h.holidayDate] = h.holidayType as HolidayType;
  }

  const billingDtrs: BillingDtrInput[] = rawRows.map(({ dtr, emp, site }) => ({
    id: dtr.id,
    siteId: site.id,
    siteName: site.siteName,
    shiftStart: dtr.shiftStart,
    shiftEnd: dtr.shiftEnd,
    isRestDay: dtr.isRestDay, breakMinutes: dtr.breakMinutes, payOvertime: dtr.otStatus === 'APPROVED',
    dailyRate: dtr.appliedDailyRate,
    ecolaDaily: dtr.appliedEcolaDaily ?? '0.00',
    isMinimumWage: true,
    employeeId: emp.id,
    employeeCode: emp.employeeCode,
    employeeName: `${emp.lastName}, ${emp.firstName}`,
    positionTitle: 'Security Guard',
  }));

  const summary = generateClientSoa({
    dtrs: billingDtrs,
    holidays: holidayMap,
    adminFeeRate: org.adminFeeRate ?? '0.1500',
    vatRate: org.vatRate ?? '0.1200',
    vatOnTotalContract: org.vatOnTotalContract ?? false,
    settings: {
      regularHoursPerDay: Number(org.regularHoursPerDay ?? 8),
      overtimeMultiplier: Number(org.overtimeMultiplier ?? 1.25),
      nightDiffMultiplier: Number(org.nightDiffMultiplier ?? 0.1),
      deductionMode: 'SPLIT_50_50',
      allowancesAreTaxable: org.allowancesAreTaxable ?? false,
    },
  });

  const soaNumber = `SOA-${billingDate.replace(/-/g, '')}-${(selectedClient?.id.slice(0, 4) || 'GEN').toUpperCase()}`;

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-line bg-card p-4 shadow-xs print:hidden">
        <div className="mb-3">
          <h1 className="text-base font-bold">Client Statement of Account (SOA) Billing</h1>
          <p className="text-xs text-ink-muted">
            Generate DOLE DO 150-16 itemized cost-plus billing statements per client company and site.
          </p>
        </div>

        <form method="GET" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <label className="mb-1 block text-[11px] font-medium text-ink-muted">Client Company</label>
            <select
              name="clientId"
              defaultValue={selectedClient?.id ?? ''}
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs"
            >
              {clients.length === 0 && <option value="">No clients configured</option>}
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-ink-muted">Site / Post Filter</label>
            <select
              name="siteId"
              defaultValue={params.siteId ?? ''}
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs"
            >
              <option value="">All Client Sites ({sitesForClient.length})</option>
              {sitesForClient.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.siteName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-ink-muted">Cutoff Start</label>
            <input
              type="date"
              name="start"
              defaultValue={cutoffStart}
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-ink-muted">Cutoff End</label>
            <input
              type="date"
              name="end"
              defaultValue={cutoffEnd}
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-ink-muted">Billing Date</label>
            <input
              type="date"
              name="billingDate"
              defaultValue={billingDate}
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs"
            />
          </div>

          <div className="flex items-end sm:col-span-2 lg:col-span-4">
            <button
              type="submit"
              className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-ink transition hover:bg-accent-hover"
            >
              Generate SOA Preview
            </button>
          </div>
        </form>
      </section>

      {selectedClient ? (
        <SoaPrint
          header={{
            soaNumber,
            billingDate,
            dueDate: addDays(billingDate, 15),
            cutoffStart,
            cutoffEnd,
            agencyName: org.name,
            agencyAddress: org.address ?? '',
            clientName: selectedClient.name,
            clientAddress: selectedClient.address ?? undefined,
            clientTin: selectedClient.tin ?? undefined,
            siteFilterLabel: params.siteId
              ? activeSites[0]?.siteName ?? 'Selected Site'
              : `All Deployed Sites (${sitesForClient.length})`,
          }}
          summary={summary}
        />
      ) : (
        <div className="rounded-xl border border-line bg-card p-6 text-center text-xs text-ink-muted">
          Add a Client Company under Sites &amp; Rates first to generate a Statement of Account.
        </div>
      )}
    </div>
  );
}

export default function BillingPage({ searchParams }: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-line bg-card p-6 text-xs text-ink-muted">
          Generating Statement of Account...
        </div>
      }
    >
      <BillingContent searchParams={searchParams} />
    </Suspense>
  );
}


