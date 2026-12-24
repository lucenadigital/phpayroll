import Link from 'next/link';
import { getPaidDays } from '@/modules/leave/paid-days';
import { and, asc, eq, gte, inArray, lte } from 'drizzle-orm';
import Decimal from 'decimal.js';
import { Info, Table2, FileText } from 'lucide-react';
import {
  db,
  employees,
  clientSites,
  dtrEntries,
  leaveEntries,
  holidayCalendar,
  employeeDeductions,
  employeeAllowances,
  payrollRuns,
  payslips,
} from '@/modules/payroll/db';
import { getOrCreateDefaultOrg } from '@/modules/payroll/db/bootstrap';
import { hasClientBilling } from '@/modules/payroll/db/features';
import { requireRole } from '@/modules/payroll/auth/session';
import { generateCutoffPayslip } from '@/modules/payroll/engine/calculator';
import { HolidayType, ShiftPayResult, AllowanceResult } from '@/modules/payroll/engine/types';
import { SmoothCollapse } from '@/components/ui/SmoothCollapse';
import { PaySlipPrint } from '@/components/ui/PaySlipPrint';
import { Tooltip } from '@/components/ui/Tooltip';
import { GuardSearchPicker } from '@/components/ui/SearchSelect';
import { CutoffControls } from '@/components/payroll/CutoffControls';
import { BatchPayrollView, BatchPayRow } from '@/components/payroll/BatchPayrollView';

interface PageProps {
  searchParams: Promise<{ employeeId?: string; start?: string; end?: string; view?: string }>;
}

export default async function PayrollPage({ searchParams }: PageProps) {
  await requireRole(['ADMIN', 'ACCOUNTANT']);
  const { employeeId, start = '2026-12-01', end = '2026-12-15', view = 'single' } = await searchParams;
  const org = await getOrCreateDefaultOrg();

  const startTs = new Date(`${start}T00:00:00+08:00`);
  const endTs = new Date(`${end}T23:59:59+08:00`);

  const [roster, sites, holidaysRows, cutoffDtrs, activeDeductions, activeAllowances, lockedRuns] = await Promise.all([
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
    db.select().from(employeeDeductions).where(and(
      eq(employeeDeductions.isActive, true),
      inArray(employeeDeductions.employeeId, db.select({ id: employees.id }).from(employees).where(eq(employees.organizationId, org.id)))
    )),
    db.select().from(employeeAllowances).where(and(
      eq(employeeAllowances.isActive, true),
      inArray(employeeAllowances.employeeId, db.select({ id: employees.id }).from(employees).where(eq(employees.organizationId, org.id)))
    )),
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
        <p className="font-semibold">No employees found yet.</p>
        <p className="mt-1 text-xs text-ink-muted">
          Add employees on <Link href="/employees" className="underline">Employees</Link> and shifts on <Link href="/dtr" className="underline">DTR</Link> first.
        </p>
      </main>
    );
  }

  const lockedRun = lockedRuns[0];
  const holidayMap: Record<string, HolidayType> = {};
  for (const h of holidaysRows) holidayMap[h.holidayDate] = h.holidayType;
  const periodStart = start;
  const periodEnd = end;
  const [leaves, history] = await Promise.all([
    db.select().from(leaveEntries).where(eq(leaveEntries.organizationId, org.id)),
    db.select().from(dtrEntries).where(and(
      eq(dtrEntries.organizationId, org.id),
      eq(dtrEntries.status, 'APPROVED'),
      gte(dtrEntries.shiftStart, new Date(Date.parse(`${periodStart}T00:00:00+08:00`) - 31 * 86_400_000)),
      lte(dtrEntries.shiftStart, new Date(`${periodEnd}T23:59:59+08:00`))
    )),
  ]);
  const paidDaysFor = (emp: (typeof roster)[number]) =>
    getPaidDays({
      emp,
      start: periodStart,
      end: periodEnd,
      holidays: holidayMap,
      dtrs: history.filter((d) => d.employeeId === emp.id),
      leaves: leaves.filter((l) => l.employeeId === emp.id),
    });

  // Compute all employees in this cutoff once
  // A locked cutoff shows what was saved, never a recalculation
  const saved = lockedRun ? await db.select().from(payslips).where(eq(payslips.payrollRunId, lockedRun.id)) : [];

  const liveRows: BatchPayRow[] = lockedRun ? [] : roster
    .map((emp): BatchPayRow | null => {
      const empDtrs = cutoffDtrs.filter((d) => d.employeeId === emp.id);
      const paidDays = paidDaysFor(emp);
      if (empDtrs.length === 0 && paidDays.length === 0) return null;

      const empDeds = activeDeductions.filter((d) => d.employeeId === emp.id);
      const empAlls = activeAllowances.filter((a) => a.employeeId === emp.id);

      const customDeductionTotal = empDeds
        .reduce((acc, d) => acc.plus(Decimal.min(d.amountPerCutoff, d.remainingBalance)), new Decimal(0))
        .toFixed(2);

      const calc = generateCutoffPayslip({
        employeeId: emp.id,
        holidays: holidayMap,
        customDeductionTotal,
        allowances: empAlls.map((a) => ({
          id: a.id,
          label: a.label,
          frequency: a.frequency,
          amount: a.amount,
        })),
        settings: {
          regularHoursPerDay: Number(org.regularHoursPerDay),
          overtimeMultiplier: Number(org.overtimeMultiplier),
          nightDiffMultiplier: Number(org.nightDiffMultiplier),
          deductionMode: 'SPLIT_50_50',
          allowancesAreTaxable: org.allowancesAreTaxable,
        },
        paidDays,
        dtrs: empDtrs.map((d) => ({
          id: d.id,
          siteId: d.siteId,
          siteName: sites.find((s) => s.id === d.siteId)?.siteName ?? 'Assigned Site',
          shiftStart: d.shiftStart,
          shiftEnd: d.shiftEnd,
          isRestDay: d.isRestDay,
          breakMinutes: d.breakMinutes,
          payOvertime: d.otStatus === 'APPROVED',
          dailyRate: d.appliedDailyRate,
          ecolaDaily: d.appliedEcolaDaily,
          isMinimumWage: true,
        })),
      });

      const totalEmployerShare = new Decimal(calc.sssEr)
        .plus(calc.ecEr)
        .plus(calc.philhealthEr)
        .plus(calc.pagibigEr)
        .toFixed(2);

      return {
        employeeId: emp.id,
        agencyName: org.name,
        agencyAddress: 'Lucena City, Quezon Province',
        cutoffLabel: `${start} to ${end}`,
        payDateLabel: new Date().toISOString().slice(0, 10),
        employeeCode: emp.employeeCode,
        employeeName: `${emp.lastName}, ${emp.firstName}`,
        sssNo: emp.sssNo ?? undefined,
        philhealthNo: emp.philhealthNo ?? undefined,
        pagibigNo: emp.pagibigNo ?? undefined,
        totalEmployerShare,
        ...calc,
        allowances: calc.allowances ?? [],
      };
    })
    .filter((x): x is BatchPayRow => x !== null);

  const savedRows: BatchPayRow[] = saved.flatMap((slip) => {
    const emp = roster.find((e) => e.id === slip.employeeId);
    if (!emp || !lockedRun) return [];
    return [{
      ...slip,
      shifts: slip.siteBreakdownJson as ShiftPayResult[],
      allowances: slip.allowanceBreakdownJson as AllowanceResult[],
      agencyName: org.name,
      agencyAddress: 'Philippines',
      cutoffLabel: `${lockedRun.cutoffStart} to ${lockedRun.cutoffEnd}`,
      payDateLabel: lockedRun.payDate,
      employeeCode: emp.employeeCode,
      employeeName: `${emp.lastName}, ${emp.firstName}`,
      sssNo: emp.sssNo ?? undefined,
      philhealthNo: emp.philhealthNo ?? undefined,
      pagibigNo: emp.pagibigNo ?? undefined,
      totalEmployerShare: new Decimal(slip.sssEr).plus(slip.ecEr).plus(slip.philhealthEr).plus(slip.pagibigEr).toFixed(2),
    }];
  });
  const allComputed = lockedRun ? savedRows : liveRows;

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
  const selectedSlip = allComputed.find((r) => r.employeeId === selectedGuard.id);

  return (
    <main className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Live Payroll &amp; Pay Slips</h1>
          <p className="text-sm text-ink-muted">
            Switch between Batch Register (Print All) and Individual Pay Slip inspection
          </p>
        </div>

        {/* View Mode Switcher */}
        <div className="flex items-center gap-1.5 rounded-xl border border-line bg-card p-1">
          <Link
            href={`/payroll?employeeId=${selectedGuard.id}&start=${start}&end=${end}&view=batch`}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              view === 'batch' ? 'bg-accent text-accent-ink' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Table2 className="h-3.5 w-3.5" />
            Batch Summary ({allComputed.length})
          </Link>
          <Link
            href={`/payroll?employeeId=${selectedGuard.id}&start=${start}&end=${end}&view=single`}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              view !== 'batch' ? 'bg-accent text-accent-ink' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            Single Pay Slip
          </Link>
        </div>
      </header>

      <CutoffControls
        cutoffStart={start}
        cutoffEnd={end}
        employeeId={selectedGuard.id}
        isLocked={Boolean(lockedRun)}
        lockedPayDate={lockedRun?.payDate}
      />

      {!lockedRun && cutoffDtrs.some((d) => d.otStatus === 'PENDING') && (
        <p className="rounded-lg border border-line bg-card p-3 text-xs font-semibold text-amber-700">
          Some overtime is still pending and is not included. <Link href="/dtr" className="underline">Review it on DTR</Link>.
        </p>
      )}

      {view === 'batch' ? (
        <BatchPayrollView rows={allComputed} cutoffStart={start} cutoffEnd={end} />
      ) : (
        <>
          <div className="flex justify-end">
            <GuardSearchPicker
              guards={guardOptions}
              selectedId={selectedGuard.id}
              sites={sites.map((s) => s.siteName)}
            />
          </div>

          {selectedSlip && (
            <SmoothCollapse
              title="Employer Statutory Shares"
              subtitle={hasClientBilling(org) ? 'Used in client Statement of Account billing' : 'Paid by the company on top of salary'}
              badge={
                hasClientBilling(org) ? <Tooltip label="Billed to hiring client store under DOLE DO 150-16">
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                    <Info className="h-3.5 w-3.5" />
                    Client Billing Data
                  </span>
                </Tooltip> : undefined
              }
            >
              <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <div className="rounded-lg bg-surface p-2.5">
                  <span className="text-ink-muted">SSS Employer (10%)</span>
                  <p className="mt-0.5 text-sm font-bold">₱{selectedSlip.sssEr}</p>
                </div>
                <div className="rounded-lg bg-surface p-2.5">
                  <span className="text-ink-muted">SSS EC (Employer)</span>
                  <p className="mt-0.5 text-sm font-bold">₱{selectedSlip.ecEr}</p>
                </div>
                <div className="rounded-lg bg-surface p-2.5">
                  <span className="text-ink-muted">PhilHealth ER (2.5%)</span>
                  <p className="mt-0.5 text-sm font-bold">₱{selectedSlip.philhealthEr}</p>
                </div>
                <div className="rounded-lg bg-surface p-2.5">
                  <span className="text-ink-muted">Pag-IBIG ER (2%)</span>
                  <p className="mt-0.5 text-sm font-bold">₱{selectedSlip.pagibigEr}</p>
                </div>
              </div>
            </SmoothCollapse>
          )}

          {!selectedSlip ? (
            <div className="rounded-xl border border-line bg-card p-6 text-center text-xs text-ink-muted">
              No approved shifts found for <strong>{selectedGuard.lastName}, {selectedGuard.firstName}</strong> between{' '}
              <strong>{start}</strong> and <strong>{end}</strong>.
            </div>
          ) : (
            <PaySlipPrint data={selectedSlip} />
          )}
        </>
      )}
    </main>
  );
}
