import Decimal from 'decimal.js';
import { calculateShiftPay } from './calculator';
import { calculateStatutoryShares } from './statutory';
import {
  DtrInput,
  HolidayType,
  PayrollSettings,
  DEFAULT_PAYROLL_SETTINGS,
} from './types';

export interface BillingDtrInput extends DtrInput {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  positionTitle?: string;
}

export interface GuardBillingLine {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  positionTitle: string;
  siteNames: string[];
  shiftsCount: number;
  regularHours: string;
  overtimeHours: string;
  nightDiffHours: string;
  // 1. Direct Labor Paid to Guard
  basicPay: string;
  overtimePay: string;
  nightDiffPay: string;
  ecolaPay: string;
  directLaborSubtotal: string;
  // 2. Employer Statutory & DOLE DO 150-16 Accruals
  sssEr: string;
  ecEr: string;
  philhealthEr: string;
  pagibigEr: string;
  thirteenthMonthAccrual: string; // Basic Pay / 12
  silAccrual: string;             // (Daily Rate * 5 / 12) * (Shifts / 13)
  retirementAccrual: string;      // (Daily Rate * 22.5 / 12) * (Shifts / 13)
  totalAccrualsAndEr: string;
  // Total Reimbursable Payroll Cost per Guard
  totalGuardCost: string;
}

export interface ClientSoaSummary {
  lines: GuardBillingLine[];
  totalShifts: number;
  totalRegularHours: string;
  totalOvertimeHours: string;
  totalNightDiffHours: string;
  // Section A: Reimbursable Direct Labor
  totalBasicPay: string;
  totalOvertimePay: string;
  totalNightDiffPay: string;
  totalEcolaPay: string;
  totalDirectLabor: string;
  // Section B: Reimbursable Statutory & DOLE DO 150-16 Accruals
  totalSssEr: string;
  totalEcEr: string;
  totalPhilhealthEr: string;
  totalPagibigEr: string;
  totalThirteenthMonth: string;
  totalSilAccrual: string;
  totalRetirementAccrual: string;
  totalAccrualsAndEr: string;
  // Section C: Total Reimbursable Payroll Cost (A + B)
  totalReimbursableCost: string;
  // Section D: Agency Margin & VAT
  adminFeeRate: string;
  adminFeeAmount: string;
  vatRate: string;
  vatOnTotalContract: boolean;
  vatBase: string;
  vatAmount: string;
  // Grand Total Due
  totalAmountDue: string;
}

export function generateClientSoa(params: {
  dtrs: BillingDtrInput[];
  holidays: Record<string, HolidayType>;
  adminFeeRate: string;        // e.g., "0.1500"
  vatRate: string;             // e.g., "0.1200"
  vatOnTotalContract: boolean; // false = VAT on Admin Fee only; true = VAT on Reimbursable + Admin Fee
  settings?: PayrollSettings;
}): ClientSoaSummary {
  const settings = params.settings ?? DEFAULT_PAYROLL_SETTINGS;
  const adminRate = new Decimal(params.adminFeeRate || '0.15');
  const vatRate = new Decimal(params.vatRate || '0.12');

  // Group DTRs by employee
  const byEmployee = new Map<string, BillingDtrInput[]>();
  for (const dtr of params.dtrs) {
    const list = byEmployee.get(dtr.employeeId) ?? [];
    list.push(dtr);
    byEmployee.set(dtr.employeeId, list);
  }

  const lines: GuardBillingLine[] = [];

  for (const [employeeId, empDtrs] of byEmployee.entries()) {
    const first = empDtrs[0];
    const shiftResults = empDtrs.map((d) => calculateShiftPay(d, params.holidays, settings));

    let regHrs = new Decimal(0);
    let otHrs = new Decimal(0);
    let ndHrs = new Decimal(0);
    let basicPay = new Decimal(0);
    let otPay = new Decimal(0);
    let ndPay = new Decimal(0);
    let ecolaPay = new Decimal(0);
    let silAccrual = new Decimal(0);
    let retirementAccrual = new Decimal(0);

    const siteSet = new Set<string>();

    empDtrs.forEach((rawDtr, idx) => {
      const res = shiftResults[idx];
      siteSet.add(rawDtr.siteName);

      regHrs = regHrs.plus(res.regularHours);
      otHrs = otHrs.plus(res.overtimeHours);
      ndHrs = ndHrs.plus(res.nightDiffHours);

      basicPay = basicPay.plus(res.regularPay);
      otPay = otPay.plus(res.overtimePay);
      ndPay = ndPay.plus(res.nightDiffPay);
      ecolaPay = ecolaPay.plus(res.ecolaPay);

      // DOLE DO 150-16 Pro-rated Accruals per shift worked (based on 26-day month / 313-day year = 26.0833 days/mo)
      // 5-day SIL monthly equiv = (Daily Rate * 5) / 12 -> per shift = (Daily Rate * 5) / 313
      // 22.5-day Retirement monthly equiv = (Daily Rate * 22.5) / 12 -> per shift = (Daily Rate * 22.5) / 313
      const dailyRate = new Decimal(rawDtr.dailyRate);
      const shiftRatio = Decimal.min(new Decimal(res.regularHours).div(settings.regularHoursPerDay), 1);
      silAccrual = silAccrual.plus(dailyRate.mul(5).div(313).mul(shiftRatio));
      retirementAccrual = retirementAccrual.plus(dailyRate.mul('22.5').div(313).mul(shiftRatio));
    });

    const directLabor = basicPay.plus(otPay).plus(ndPay).plus(ecolaPay).toDecimalPlaces(2);

    // Estimate monthly basis (x2 for semi-monthly cutoff) and compute ER shares for this cutoff
    const stat = calculateStatutoryShares(
      directLabor.mul(2),
      basicPay.mul(2),
      'SPLIT_50_50'
    );

    const thirteenthMonth = basicPay.div(12).toDecimalPlaces(2);
    const silRounded = silAccrual.toDecimalPlaces(2);
    const retirementRounded = retirementAccrual.toDecimalPlaces(2);

    const totalAccrualsAndEr = new Decimal(stat.sssEr)
      .plus(stat.ecEr)
      .plus(stat.philhealthEr)
      .plus(stat.pagibigEr)
      .plus(thirteenthMonth)
      .plus(silRounded)
      .plus(retirementRounded)
      .toDecimalPlaces(2);

    const totalGuardCost = directLabor.plus(totalAccrualsAndEr).toDecimalPlaces(2);

    lines.push({
      employeeId,
      employeeCode: first.employeeCode,
      employeeName: first.employeeName,
      positionTitle: first.positionTitle ?? 'Security Guard',
      siteNames: Array.from(siteSet),
      shiftsCount: empDtrs.length,
      regularHours: regHrs.toFixed(2),
      overtimeHours: otHrs.toFixed(2),
      nightDiffHours: ndHrs.toFixed(2),
      basicPay: basicPay.toFixed(2),
      overtimePay: otPay.toFixed(2),
      nightDiffPay: ndPay.toFixed(2),
      ecolaPay: ecolaPay.toFixed(2),
      directLaborSubtotal: directLabor.toFixed(2),
      sssEr: stat.sssEr,
      ecEr: stat.ecEr,
      philhealthEr: stat.philhealthEr,
      pagibigEr: stat.pagibigEr,
      thirteenthMonthAccrual: thirteenthMonth.toFixed(2),
      silAccrual: silRounded.toFixed(2),
      retirementAccrual: retirementRounded.toFixed(2),
      totalAccrualsAndEr: totalAccrualsAndEr.toFixed(2),
      totalGuardCost: totalGuardCost.toFixed(2),
    });
  }

  lines.sort((a, b) => a.employeeName.localeCompare(b.employeeName));

  // Aggregate Grand Totals
  const sumField = (fn: (l: GuardBillingLine) => string) =>
    lines.reduce((acc, l) => acc.plus(fn(l)), new Decimal(0)).toDecimalPlaces(2);

  const totalShifts = lines.reduce((acc, l) => acc + l.shiftsCount, 0);
  const totalRegularHours = sumField((l) => l.regularHours);
  const totalOvertimeHours = sumField((l) => l.overtimeHours);
  const totalNightDiffHours = sumField((l) => l.nightDiffHours);

  const totalBasicPay = sumField((l) => l.basicPay);
  const totalOvertimePay = sumField((l) => l.overtimePay);
  const totalNightDiffPay = sumField((l) => l.nightDiffPay);
  const totalEcolaPay = sumField((l) => l.ecolaPay);
  const totalDirectLabor = sumField((l) => l.directLaborSubtotal);

  const totalSssEr = sumField((l) => l.sssEr);
  const totalEcEr = sumField((l) => l.ecEr);
  const totalPhilhealthEr = sumField((l) => l.philhealthEr);
  const totalPagibigEr = sumField((l) => l.pagibigEr);
  const totalThirteenthMonth = sumField((l) => l.thirteenthMonthAccrual);
  const totalSilAccrual = sumField((l) => l.silAccrual);
  const totalRetirementAccrual = sumField((l) => l.retirementAccrual);
  const totalAccrualsAndEr = sumField((l) => l.totalAccrualsAndEr);

  const totalReimbursableCost = totalDirectLabor.plus(totalAccrualsAndEr).toDecimalPlaces(2);
  const adminFeeAmount = totalReimbursableCost.mul(adminRate).toDecimalPlaces(2);

  const vatBase = params.vatOnTotalContract
    ? totalReimbursableCost.plus(adminFeeAmount)
    : adminFeeAmount;
  const vatAmount = vatBase.mul(vatRate).toDecimalPlaces(2);
  const totalAmountDue = totalReimbursableCost.plus(adminFeeAmount).plus(vatAmount).toDecimalPlaces(2);

  return {
    lines,
    totalShifts,
    totalRegularHours: totalRegularHours.toFixed(2),
    totalOvertimeHours: totalOvertimeHours.toFixed(2),
    totalNightDiffHours: totalNightDiffHours.toFixed(2),
    totalBasicPay: totalBasicPay.toFixed(2),
    totalOvertimePay: totalOvertimePay.toFixed(2),
    totalNightDiffPay: totalNightDiffPay.toFixed(2),
    totalEcolaPay: totalEcolaPay.toFixed(2),
    totalDirectLabor: totalDirectLabor.toFixed(2),
    totalSssEr: totalSssEr.toFixed(2),
    totalEcEr: totalEcEr.toFixed(2),
    totalPhilhealthEr: totalPhilhealthEr.toFixed(2),
    totalPagibigEr: totalPagibigEr.toFixed(2),
    totalThirteenthMonth: totalThirteenthMonth.toFixed(2),
    totalSilAccrual: totalSilAccrual.toFixed(2),
    totalRetirementAccrual: totalRetirementAccrual.toFixed(2),
    totalAccrualsAndEr: totalAccrualsAndEr.toFixed(2),
    totalReimbursableCost: totalReimbursableCost.toFixed(2),
    adminFeeRate: adminRate.toFixed(4),
    adminFeeAmount: adminFeeAmount.toFixed(2),
    vatRate: vatRate.toFixed(4),
    vatOnTotalContract: params.vatOnTotalContract,
    vatBase: vatBase.toFixed(2),
    vatAmount: vatAmount.toFixed(2),
    totalAmountDue: totalAmountDue.toFixed(2),
  };
}
