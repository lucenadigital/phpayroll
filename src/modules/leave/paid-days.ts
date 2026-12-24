import Decimal from 'decimal.js';
import type { HolidayType, ShiftPayResult } from '@/modules/payroll/engine/types';

// Leave and unworked-holiday pay rules live here. Adjust once an accountant confirms them.
// Paid days are treated as normal (taxable) salary. Maternity is recorded only, not paid here.
export const LEAVE_TYPES = ['Vacation', 'Sick', 'Birthday', 'Service Incentive', 'Maternity', 'Paternity', 'Solo Parent'];

interface Input {
  emp: { restDays: string; dateHired: string | null; separatedOn: string | null };
  start: string;
  end: string;
  dtrs: { shiftStart: Date; appliedDailyRate: string }[]; // this employee, from 31 days before start
  leaves: { leaveType: string; paid: boolean; startDate: string; endDate: string }[];
  holidays: Record<string, HolidayType>;
}

const manilaDate = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
const addDays = (date: string, n: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export function getPaidDays({ emp, start, end, dtrs, leaves, holidays }: Input): ShiftPayResult[] {
  const worked = new Set(dtrs.map((d) => manilaDate(d.shiftStart)));
  const rest = emp.restDays.split(',').filter(Boolean).map(Number);
  const isRest = (date: string) => rest.includes(new Date(`${date}T00:00:00Z`).getUTCDay());
  const leaveOn = (date: string) => leaves.find((l) => l.startDate <= date && l.endDate >= date);

  // Daily rate from the most recent shift; without one there is nothing to pay from
  const latest = [...dtrs].sort((a, b) => b.shiftStart.getTime() - a.shiftStart.getTime())[0];
  if (!latest) return [];
  const rate = new Decimal(latest.appliedDailyRate).toFixed(2);

  // DOLE: present or on paid leave on the last workday before the regular holiday
  const qualifies = (holiday: string) => {
    for (let i = 1; i <= 14; i++) {
      const day = addDays(holiday, -i);
      if (worked.has(day) || leaveOn(day)?.paid) return true;
      if (!isRest(day) && !holidays[day]) return false;
    }
    return false;
  };

  const result: ShiftPayResult[] = [];
  for (let date = start; date <= end; date = addDays(date, 1)) {
    if (worked.has(date)) continue;
    if ((emp.dateHired && date < emp.dateHired) || (emp.separatedOn && date > emp.separatedOn)) continue;
    const leave = leaveOn(date);
    let label = '';
    if (holidays[date] === 'REGULAR') {
      if (leave?.paid || qualifies(date)) label = 'Regular holiday (not worked)';
    } else if (leave?.paid && !isRest(date) && !holidays[date]) {
      label = `${leave.leaveType} leave`;
    }
    if (!label) continue;
    result.push({
      dtrId: `paid-${date}`, siteId: '', siteName: label, dateLabel: date,
      regularHours: '0.00', overtimeHours: '0.00', nightDiffHours: '0.00',
      regularPay: rate, overtimePay: '0.00', nightDiffPay: '0.00', ecolaPay: '0.00', totalShiftPay: rate,
    });
  }
  return result;
}
