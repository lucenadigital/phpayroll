import Link from 'next/link';
import { and, asc, eq, gte, lte } from 'drizzle-orm';
import Decimal from 'decimal.js';
import { Info } from 'lucide-react';
import {
  db,
  employees,
  clientSites,
  dtrEntries,
  holidayCalendar,
  employeeDeductions,
  payrollRuns,
} from '@/modules/payroll/db';
import { getOrCreateDefaultOrg } from '@/modules/payroll/db/bootstrap';
import { generateCutoffPayslip } from '@/modules/payroll/engine/calculator';
import { HolidayType } from '@/modules/payroll/engine/types';
import { SmoothCollapse } from '@/components/ui/SmoothCollapse';
import { PaySlipPrint } from '@/components/ui/PaySlipPrint';
import { Tooltip } from '@/components/ui/Tooltip';
import { GuardSearchPicker } from '@/components/ui/SearchSelect';
import { CutoffControls } from '@/components/payroll/CutoffControls';

interface PageProps {
  searchParams: Promise<{ employeeId?: string; start?: string; end?: string }>;
}

export default async function PayrollPage({ searchParams }: PageProps) {
  const { employeeId, start = '2026-12-01', end = '2026-12-15' } = await searchParams;
  const org = await getOrCreateDefaultOrg();

  const startTs = new Date(`${start}T00:00:00+08:00`);
  const endTs = new Date(`${end}T23:59:59+08:00`);

  const [roster, sites, holidaysRows, cutoffDtrs, activeDeductions, lockedRuns] = await Promise.all([
    db.select().from(employees).where(eq(employees.organizationId, org.id)).orderBy(asc(employees.lastName)),
    db.select().from(clientSites).where(eq(clientSites.organizationId, org.id)),
    db.select().from(holidayCalendar).where(eq(holidayCalendar.organizationId, org.id)),
    db
      .select()
      .from(dtrEntries)
      .where(
        and(
          eq(dtrEntries.organizationId, org.id),
          eq(dtrEntries.status, 'APPROVED'),
          gte(dtrEntries.shiftStart, startTs),
          lte(dtrEntries.shiftStart, endTs)
        )
      ),
    db.select().from(employeeDeductions).where(eq(employeeDeductions.isActive, true)),
    db
      .select()
      .from(payrollRuns)
      .where(
        and(
          eq(payrollRuns.organizationId, org.id),
          eq(payrollRuns.cutoffStart, start),
          eq(payrollRuns.cutoffEnd, end),
          eq(payrollRuns.status, 'LOCKED')
        )
      ),
  ]);

  if (roster.length === 0) {
    return (
      <main className="rounded-xl border border-line bg-card p-6 text-sm">
        <p className="font-semibold">No guards or employees found yet.</p>
        <p className="mt-1 text-xs text-ink-muted">
          Add employees on <Link href="/employees" className="underline">Employees</Link> and shifts on <Link href="/dtr" className="underline">DTR</Link> first.
        </p>
      </main>
    );
  }

  const lockedRun = lockedRuns[0];
  const guardOptions = roster.map((g) => {
    const empSiteIds = new Set(cutoffDtrs.filter((d) => d.employeeId === g.id).map((d) => d.siteId));
    const siteNames = sites.filter((s) => empSiteIds.has(s.id)).map((s) => s.siteName);
    return {
      id: g.id,
      employeeCode: g.employeeCode,
      fullName: `${g.lastName}, ${g.firstName}`,
      siteNames,
    };
  });

  const selectedGuard = roster.find((e) => e.id === employeeId) ?? roster[0];
  const guardDtrs = cutoffDtrs.filter((d) => d.employeeId === selectedGuard.id);
  const guardDeds = activeDeductions.filter((d) => d.employeeId === selectedGuard.id);

  const holidayMap: Record<string, HolidayType> = {};
  for (const h of holidaysRows) holidayMap[h.holidayDate] = h.holidayType;

  const customDeductionTotal = guardDeds
    .reduce((acc, d) => acc.plus(Decimal.min(d.amountPerCutoff, d.remainingBalance)), new Decimal(0))
    .toFixed(2);

  const computed = generateCutoffPayslip({
    employeeId: selectedGuard.id,
    holidays: holidayMap,
    customDeductionTotal,
    settings: {
      regularHoursPerDay: Number(org.regularHoursPerDay),
      overtimeMultiplier: Number(org.overtimeMultiplier),
      nightDiffMultiplier: Number(org.nightDiffMultiplier),
      deductionMode: 'SPLIT_50_50',
    },
    dtrs: guardDtrs.map((d) => ({
      id: d.id,
      siteId: d.siteId,
      siteName: sites.find((s) => s.id === d.siteId)?.siteName ?? 'Assigned Site',
      shiftStart: d.shiftStart,
      shiftEnd: d.shiftEnd,
      isRestDay: d.isRestDay,
      dailyRate: d.appliedDailyRate,
      ecolaDaily: d.appliedEcolaDaily,
      isMinimumWage: true,
    })),
  });

  return (
    <main className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Live Payroll & Pay Slips</h1>
          <p className="text-sm text-ink-muted">
            Flexible cutoff periods • Any pay release date • SHA-256 locked archive
          </p>
        </div>

        <GuardSearchPicker
          guards={guardOptions}
          selectedId={selectedGuard.id}
          sites={sites.map((s) => s.siteName)}
        />
      </header>

      <CutoffControls
        cutoffStart={start}
        cutoffEnd={end}
        employeeId={selectedGuard.id}
        isLocked={Boolean(lockedRun)}
        lockedPayDate={lockedRun?.payDate}
      />

      <SmoothCollapse
        title="Employer Statutory Shares (Client-Billable Preview)"
        subtitle="Saved per cutoff for Phase 2 Client Statement of Account billing"
        badge={
          <Tooltip label="Billed to hiring client store under DOLE DO 150-16">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
              <Info className="h-3.5 w-3.5" />
              Client Billing Data
            </span>
          </Tooltip>
        }
      >
        <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
          <div className="rounded-lg bg-surface p-2.5">
            <span className="text-ink-muted">SSS Employer (10%)</span>
            <p className="mt-0.5 text-sm font-bold">₱{computed.sssEr}</p>
          </div>
          <div className="rounded-lg bg-surface p-2.5">
            <span className="text-ink-muted">SSS EC (Employer)</span>
            <p className="mt-0.5 text-sm font-bold">₱{computed.ecEr}</p>
          </div>
          <div className="rounded-lg bg-surface p-2.5">
            <span className="text-ink-muted">PhilHealth ER (2.5%)</span>
            <p className="mt-0.5 text-sm font-bold">₱{computed.philhealthEr}</p>
          </div>
          <div className="rounded-lg bg-surface p-2.5">
            <span className="text-ink-muted">Pag-IBIG ER (2%)</span>
            <p className="mt-0.5 text-sm font-bold">₱{computed.pagibigEr}</p>
          </div>
        </div>
      </SmoothCollapse>

      {guardDtrs.length === 0 ? (
        <div className="rounded-xl border border-line bg-card p-6 text-center text-xs text-ink-muted">
          No approved DTR shifts found for <strong>{selectedGuard.lastName}, {selectedGuard.firstName}</strong> between{' '}
          <strong>{start}</strong> and <strong>{end}</strong>.
        </div>
      ) : (
        <PaySlipPrint
          data={{
            agencyName: org.name,
            agencyAddress: 'Lucena City, Quezon Province',
            cutoffLabel: `${start} to ${end}`,
            payDateLabel: lockedRun?.payDate ?? new Date().toISOString().slice(0, 10),
            employeeCode: selectedGuard.employeeCode,
            employeeName: `${selectedGuard.lastName}, ${selectedGuard.firstName}`,
            sssNo: selectedGuard.sssNo ?? undefined,
            philhealthNo: selectedGuard.philhealthNo ?? undefined,
            pagibigNo: selectedGuard.pagibigNo ?? undefined,
            ...computed,
          }}
        />
      )}
    </main>
  );
}
