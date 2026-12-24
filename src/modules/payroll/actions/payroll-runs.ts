'use server';

import { revalidatePath } from 'next/cache';
import { and, eq, gte, lte } from 'drizzle-orm';
import Decimal from 'decimal.js';
import {
  db,
  employees,
  clientSites,
  dtrEntries,
  holidayCalendar,
  employeeDeductions,
  employeeAllowances,
  payrollRuns,
  payslips,
} from '../db';
import { getOrCreateDefaultOrg } from '../db/bootstrap';
import { generateCutoffPayslip } from '../engine/calculator';
import { HolidayType } from '../engine/types';

export async function finalizePayrollRun(params: {
  cutoffStart: string;
  cutoffEnd: string;
  payDate: string;
}) {
  const org = await getOrCreateDefaultOrg();

  // Prevent locking the exact same cutoff twice
  const existing = await db
    .select()
    .from(payrollRuns)
    .where(
      and(
        eq(payrollRuns.organizationId, org.id),
        eq(payrollRuns.cutoffStart, params.cutoffStart),
        eq(payrollRuns.cutoffEnd, params.cutoffEnd),
        eq(payrollRuns.status, 'LOCKED')
      )
    );

  if (existing.length > 0) {
    throw new Error('This cutoff period is already locked and finalized.');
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
    db.select().from(employeeDeductions).where(eq(employeeDeductions.isActive, true)),
    db.select().from(employeeAllowances).where(eq(employeeAllowances.isActive, true)),
  ]);

  const holidayMap: Record<string, HolidayType> = {};
  for (const h of holidaysRows) holidayMap[h.holidayDate] = h.holidayType;

  const [run] = await db
    .insert(payrollRuns)
    .values({
      organizationId: org.id,
      cutoffStart: params.cutoffStart,
      cutoffEnd: params.cutoffEnd,
      payDate: params.payDate,
      deductionMode: 'SPLIT_50_50',
      status: 'LOCKED',
    })
    .returning();

  for (const emp of roster) {
    const empDtrs = cutoffDtrs.filter((d) => d.employeeId === emp.id);
    if (empDtrs.length === 0) continue;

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
      dtrs: empDtrs.map((d) => ({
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

    await db.insert(payslips).values({
      payrollRunId: run.id,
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
    });

    // Deduct installment / Vale balances automatically
    for (const ded of empDeds) {
      const applied = Decimal.min(ded.amountPerCutoff, ded.remainingBalance);
      const nextBal = new Decimal(ded.remainingBalance).minus(applied);
      await db
        .update(employeeDeductions)
        .set({
          remainingBalance: nextBal.toFixed(2),
          isActive: nextBal.gt(0),
        })
        .where(eq(employeeDeductions.id, ded.id));
    }
  }

  revalidatePath('/payroll');
  revalidatePath('/employees');
}
