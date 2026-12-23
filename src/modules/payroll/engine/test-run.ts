import { generateCutoffPayslip } from './calculator';

const result = generateCutoffPayslip({
  employeeId: 'guard-001',
  holidays: { '2026-12-22': 'REGULAR' }, // Dec 22 = Regular Holiday (200%), Dec 23 = Normal
  customDeductionTotal: '500.00', // e.g., ₱500 Vale / Cash Advance
  dtrs: [
    {
      id: 'dtr-1',
      siteId: 'store-a',
      siteName: 'Store A (Lucena)',
      shiftStart: new Date('2026-12-22T19:00:00+08:00'), // 7:00 PM Dec 22
      shiftEnd: new Date('2026-12-23T07:00:00+08:00'),   // 7:00 AM Dec 23
      isRestDay: false,
      dailyRate: '645.00',
      ecolaDaily: '0.00',
      isMinimumWage: true,
    },
    {
      id: 'dtr-2',
      siteId: 'store-b',
      siteName: 'Store B (Sariaya)',
      shiftStart: new Date('2026-12-24T07:00:00+08:00'), // 7:00 AM Dec 24 (Day Shift)
      shiftEnd: new Date('2026-12-24T19:00:00+08:00'),   // 7:00 PM Dec 24
      isRestDay: false,
      dailyRate: '580.00',
      ecolaDaily: '0.00',
      isMinimumWage: true,
    },
  ],
});

console.log(JSON.stringify(result, null, 2));
