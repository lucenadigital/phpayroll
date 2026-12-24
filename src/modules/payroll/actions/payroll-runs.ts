'use server';

import { revalidatePath } from 'next/cache';
import { getPaidDays } from '@/modules/leave/paid-days';
import { and, eq, gte, inArray, lte } from 'drizzle-orm';
import Decimal from 'decimal.js';
import type { BatchItem } from 'drizzle-orm/batch';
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
} from '../db';
import { getOrCreateDefaultOrg } from '../db/bootstrap';
import { requireRole } from '../auth/session';
import { generateCutoffPayslip } from '../engine/calculator';
import { HolidayType } from '../engine/types';

export async function finalizePayrollRun(params: {
  cutoffStart: string;
  cutoffEnd: string;
  payDate: string;
}) {
  await requireRole(['ADMIN', 'ACCOUNTANT']);
  const org = await getOrCreateDefaultOrg();

  // Prevent locking the exact same cutoff twice
  const existing = await db
    .select()
    .from(payrollRuns)
    .where(
      and(
        eq(payrollRuns.organizationId, org.id),
        lte(payrollRuns.cutoffStart, params.cutoffEnd),
        gte(payrollRuns.cutoffEnd, params.cutoffStart),
        eq(payrollRuns.status, 'LOCKED')
      )
    );

  if (existing.length > 0) {
    return { error: 'These dates overlap a cutoff that is already locked.' };
  }

  const startTs = new Date(`${params.cutoffStart}T00:00:00+08:00`);
  const endTs = new Date(`${params.cutoffEnd}T23:59:59+08:00`);

  const [roster, sites, holidaysRows, cutoffDtrs, activeDeds, activeAlls] = await Promise.all([
    db.select().from(employees).where(eq(employees.organizationId, org.id)),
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
  ]);

  if (cutoffDtrs.some((d) => d.otStatus === 'PENDING')) {
    return { error: 'Approve or reject all pending overtime on the DTR page first.' };
  }

  const holidayMap: Record<string, HolidayType> = {};
  for (const h of holidaysRows) holidayMap[h.holidayDate] = h.holidayType;
  const periodStart = params.cutoffStart;
  const periodEnd = params.cutoffEnd;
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

  const runId = crypto.randomUUID();
  const insertRun = db
    .insert(payrollRuns)
    .values({
      id: runId,
      organizationId: org.id,
      cutoffStart: params.cutoffStart,
      cutoffEnd: params.cutoffEnd,
      payDate: params.payDate,
      deductionMode: 'SPLIT_50_50',
      status: 'LOCKED',
    });
  const writes: BatchItem<'pg'>[] = [];

  for (const emp of roster) {
    const empDtrs = cutoffDtrs.filter((d) => d.employeeId === emp.id);
    const paidDays = paidDaysFor(emp);
    if (empDtrs.length === 0 && paidDays.length === 0) continue;

    const empDeds = activeDeds.filter((d) => d.employeeId === emp.id);
    const empAlls = activeAlls.filter((a) => a.employeeId === emp.id);

    const customDeductionTotal = empDeds
      .reduce((acc, d) => acc.plus(Decimal.min(d.amountPerCutoff, d.remainingBalance)), new Decimal(0))
      .toFixed(2);

    const computed = generateCutoffPayslip({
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

    writes.push(db.insert(payslips).values({
      payrollRunId: runId,
      employeeId: emp.id,
      siteBreakdownJson: computed.shifts,
      allowanceBreakdownJson: computed.allowances,
      totalAllowances: computed.totalAllowances,
      grossPay: computed.grossPay,
      sssEe: computed.sssEe,
      philhealthEe: computed.philhealthEe,
      pagibigEe: computed.pagibigEe,
      withholdingTax: computed.withholdingTax,
      customDeductions: computed.customDeductions,
      netPay: computed.netPay,
      sssEr: computed.sssEr,
      ecEr: computed.ecEr,
      philhealthEr: computed.philhealthEr,
      pagibigEr: computed.pagibigEr,
      integrityHash: computed.integrityHash,
    }));

    // Deduct installment / Vale balances automatically
    let collectable = new Decimal(computed.customDeductions);
    for (const ded of empDeds) {
      const applied = Decimal.min(ded.amountPerCutoff, ded.remainingBalance, collectable);
      collectable = collectable.minus(applied);
      const nextBal = new Decimal(ded.remainingBalance).minus(applied);
      writes.push(db
        .update(employeeDeductions)
        .set({
          remainingBalance: nextBal.toFixed(2),
          isActive: nextBal.gt(0),
        })
        .where(eq(employeeDeductions.id, ded.id)));
    }
  }

  // Neon runs a batch as one transaction: everything saves, or nothing does
  await db.batch([insertRun, ...writes]);

  revalidatePath('/payroll');
  revalidatePath('/employees');
}
