import crypto from 'crypto';
import Decimal from 'decimal.js';
import { splitShiftAtMidnight } from './shift-splitter';
import { calculateStatutoryShares } from './statutory';
import {
  DtrInput,
  HolidayType,
  PayrollSettings,
  ShiftPayResult,
  DEFAULT_PAYROLL_SETTINGS,
} from './types';

function getDayMultipliers(holiday: HolidayType, isRestDay: boolean, otMult: Decimal) {
  let regMult = new Decimal(1);
  if (holiday === 'REGULAR') {
    regMult = isRestDay ? new Decimal('2.60') : new Decimal('2.00');
  } else if (holiday === 'SPECIAL_NON_WORKING') {
    regMult = isRestDay ? new Decimal('1.50') : new Decimal('1.30');
  } else if (isRestDay) {
    regMult = new Decimal('1.30');
  }
  const effectiveOtMult = regMult.gt(1) ? regMult.mul('1.30') : otMult;
  return { regMult, effectiveOtMult };
}

export function calculateShiftPay(
  dtr: DtrInput,
  holidays: Record<string, HolidayType>,
  settings: PayrollSettings = DEFAULT_PAYROLL_SETTINGS
): ShiftPayResult {
  const hourly = new Decimal(dtr.dailyRate).div(settings.regularHoursPerDay);
  const otBaseMult = new Decimal(settings.overtimeMultiplier);
  const ndMult = new Decimal(settings.nightDiffMultiplier);
  const segments = splitShiftAtMidnight(dtr.shiftStart, dtr.shiftEnd);

  let remRegCap = new Decimal(settings.regularHoursPerDay);
  let totRegHrs = new Decimal(0), totOtHrs = new Decimal(0), totNdHrs = new Decimal(0);
  let regPay = new Decimal(0), otPay = new Decimal(0), ndPay = new Decimal(0);

  for (const seg of segments) {
    const segHrs = new Decimal(seg.hours);
    const segNdHrs = new Decimal(seg.nightDiffHours);
    const segRegHrs = Decimal.min(segHrs, remRegCap);
    const segOtHrs = segHrs.minus(segRegHrs);
    remRegCap = remRegCap.minus(segRegHrs);

    const { regMult, effectiveOtMult } = getDayMultipliers(
      holidays[seg.calendarDate] ?? 'NONE',
      dtr.isRestDay,
      otBaseMult
    );

    regPay = regPay.plus(hourly.mul(regMult).mul(segRegHrs));
    otPay = otPay.plus(hourly.mul(effectiveOtMult).mul(segOtHrs));

    // Night diff stacks on the effective hourly rate of that segment
    const ndRegHrs = Decimal.min(segNdHrs, segRegHrs);
    const ndOtHrs = Decimal.max(0, segNdHrs.minus(ndRegHrs));
    ndPay = ndPay
      .plus(hourly.mul(regMult).mul(ndRegHrs).mul(ndMult))
      .plus(hourly.mul(effectiveOtMult).mul(ndOtHrs).mul(ndMult));

    totRegHrs = totRegHrs.plus(segRegHrs);
    totOtHrs = totOtHrs.plus(segOtHrs);
    totNdHrs = totNdHrs.plus(segNdHrs);
  }

  const totalHours = totRegHrs.plus(totOtHrs);
  const ecolaPay = new Decimal(dtr.ecolaDaily).mul(
    Decimal.min(totalHours, settings.regularHoursPerDay).div(settings.regularHoursPerDay)
  );
  const totalShiftPay = regPay.plus(otPay).plus(ndPay).plus(ecolaPay).toDecimalPlaces(2);

  return {
    dtrId: dtr.id,
    siteId: dtr.siteId,
    siteName: dtr.siteName,
    dateLabel: segments[0]?.calendarDate ?? '',
    regularHours: totRegHrs.toFixed(2),
    overtimeHours: totOtHrs.toFixed(2),
    nightDiffHours: totNdHrs.toFixed(2),
    regularPay: regPay.toDecimalPlaces(2).toFixed(2),
    overtimePay: otPay.toDecimalPlaces(2).toFixed(2),
    nightDiffPay: ndPay.toDecimalPlaces(2).toFixed(2),
    ecolaPay: ecolaPay.toDecimalPlaces(2).toFixed(2),
    totalShiftPay: totalShiftPay.toFixed(2),
  };
}

export function generateCutoffPayslip(params: {
  employeeId: string;
  dtrs: DtrInput[];
  holidays: Record<string, HolidayType>;
  customDeductionTotal: string;
  priorCutoffGross?: string;
  settings?: PayrollSettings;
}) {
  const settings = params.settings ?? DEFAULT_PAYROLL_SETTINGS;
  const shifts = params.dtrs.map((d) => calculateShiftPay(d, params.holidays, settings));

  const grossPay = shifts.reduce((acc, s) => acc.plus(s.totalShiftPay), new Decimal(0));
  const basicPay = shifts.reduce((acc, s) => acc.plus(s.regularPay), new Decimal(0));
  const estMonthlyGross = params.priorCutoffGross
    ? grossPay.plus(params.priorCutoffGross)
    : grossPay.mul(2);
  const estMonthlyBasic = basicPay.mul(2);

  const stat = calculateStatutoryShares(estMonthlyGross, estMonthlyBasic, settings.deductionMode);
  const customDed = new Decimal(params.customDeductionTotal);
  const totalDed = new Decimal(stat.sssEe)
    .plus(stat.philhealthEe)
    .plus(stat.pagibigEe)
    .plus(customDed);
  const netPay = Decimal.max(0, grossPay.minus(totalDed)).toDecimalPlaces(2);

  const payload = JSON.stringify({ employeeId: params.employeeId, grossPay, netPay, shifts });
  const integrityHash = crypto.createHash('sha256').update(payload).digest('hex');

  return {
    shifts,
    grossPay: grossPay.toFixed(2),
    ...stat,
    withholdingTax: '0.00', // MWE / <= ₱20,833 monthly exempt
    customDeductions: customDed.toFixed(2),
    netPay: netPay.toFixed(2),
    integrityHash,
  };
}
