import { SeedPayload } from '@/modules/payroll/actions/dev-seed';

function buildNightShifts(
  startDay: number,
  endDay: number,
  siteName: string,
  offDays: number[] = []
) {
  const shifts = [];
  for (let d = startDay; d <= endDay; d++) {
    if (offDays.includes(d)) continue;
    const dd = String(d).padStart(2, '0');
    const nextDate = new Date(Date.UTC(2026, 11, d + 1)).toISOString().slice(0, 10);
    shifts.push({
      siteName,
      shiftStart: `2026-12-${dd}T19:00:00+08:00`,
      shiftEnd: `${nextDate}T07:00:00+08:00`,
    });
  }
  return shifts;
}

export function buildDec1To23Seed(): SeedPayload {
  return {
    holidays: [
      { holidayDate: '2026-12-08', name: 'Feast of the Immaculate Conception', holidayType: 'SPECIAL_NON_WORKING' },
      { holidayDate: '2026-12-24', name: 'Christmas Eve', holidayType: 'SPECIAL_NON_WORKING' },
      { holidayDate: '2026-12-25', name: 'Christmas Day', holidayType: 'REGULAR' },
      { holidayDate: '2026-12-30', name: 'Rizal Day', holidayType: 'REGULAR' },
    ],
    companies: [
      {
        name: 'Quezon Retail & Logistics Corp',
        address: 'Lucena City, Quezon',
        sites: [
          { siteName: 'Store A - Main Warehouse', dailyRate: '645.00', effectiveDate: '2026-12-01', requiredStaffPerShift: 2 },
          { siteName: 'Store B - South Parking', dailyRate: '580.00', effectiveDate: '2026-12-01', requiredStaffPerShift: 2 },
          { siteName: 'Store C - Mall Annex', dailyRate: '620.00', effectiveDate: '2026-12-01', requiredStaffPerShift: 2 },
        ],
      },
    ],
    employees: [
      {
        employeeCode: 'SG-101',
        firstName: 'Ricardo',
        lastName: 'Dalisay',
        sssNo: '34-1019283-4',
        philhealthNo: '02-112233445-1',
        pagibigNo: '1210-1001-2001',
        deductions: [{ label: 'Vale Cash Advance', deductionType: 'ONE_TIME', amountPerCutoff: '500.00', remainingBalance: '500.00' }],
        shifts: buildNightShifts(1, 23, 'Store A - Main Warehouse'), // 23 straight nights (0 day off)
      },
      {
        employeeCode: 'SG-102',
        firstName: 'Bernardo',
        lastName: 'Carpio',
        sssNo: '34-2029384-5',
        philhealthNo: '02-223344556-2',
        pagibigNo: '1210-1001-2002',
        deductions: [{ label: 'Uniform Set Installment', deductionType: 'INSTALLMENT', amountPerCutoff: '250.00', remainingBalance: '1500.00' }],
        shifts: [
          ...buildNightShifts(1, 15, 'Store A - Main Warehouse'), // ₱645/day Dec 1-15
          ...buildNightShifts(16, 23, 'Store B - South Parking'), // ₱580/day Dec 16-23 (Mid-cutoff transfer)
        ],
      },
      {
        employeeCode: 'SG-103',
        firstName: 'Mateo',
        lastName: 'Macapagal',
        sssNo: '34-3039485-6',
        philhealthNo: '02-334455667-3',
        pagibigNo: '1210-1001-2003',
        deductions: [],
        shifts: buildNightShifts(1, 23, 'Store B - South Parking', [15]), // 1 day off on Dec 15 (22 shifts)
      },
      {
        employeeCode: 'SG-104',
        firstName: 'Danilo',
        lastName: 'Magtanggol',
        sssNo: '34-4049586-7',
        philhealthNo: '02-445566778-4',
        pagibigNo: '1210-1001-2004',
        deductions: [{ label: 'Medical / Neuro Exam', deductionType: 'INSTALLMENT', amountPerCutoff: '200.00', remainingBalance: '800.00' }],
        shifts: buildNightShifts(1, 23, 'Store B - South Parking'), // 23 straight nights (0 day off)
      },
      {
        employeeCode: 'SG-105',
        firstName: 'Rowena',
        lastName: 'Bautista',
        sssNo: '34-5059687-8',
        philhealthNo: '02-556677889-5',
        pagibigNo: '1210-1001-2005',
        deductions: [],
        shifts: [
          ...buildNightShifts(1, 17, 'Store C - Mall Annex', [10]), // 1 day off on Dec 10
          // Reliever no-show: stayed 24 hours (Dec 18 7PM -> Dec 19 7PM), then rested Dec 19 night
          {
            siteName: 'Store C - Mall Annex',
            shiftStart: '2026-12-18T19:00:00+08:00',
            shiftEnd: '2026-12-19T19:00:00+08:00',
          },
          ...buildNightShifts(20, 23, 'Store C - Mall Annex'),
        ],
      },
      {
        employeeCode: 'SG-106',
        firstName: 'Crisostomo',
        lastName: 'Ibarra',
        sssNo: '34-6069788-9',
        philhealthNo: '02-667788990-6',
        pagibigNo: '1210-1001-2006',
        deductions: [{ label: 'Vale Emergency', deductionType: 'ONE_TIME', amountPerCutoff: '300.00', remainingBalance: '300.00' }],
        shifts: [
          ...buildNightShifts(1, 18, 'Store C - Mall Annex'),
          // Reliever takes next 24-hour stretch (Dec 19 7PM -> Dec 20 7PM)
          {
            siteName: 'Store C - Mall Annex',
            shiftStart: '2026-12-19T19:00:00+08:00',
            shiftEnd: '2026-12-20T19:00:00+08:00',
          },
          ...buildNightShifts(21, 23, 'Store C - Mall Annex'),
        ],
      },
    ],
  };
}
