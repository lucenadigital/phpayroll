export type HolidayType = 'NONE' | 'SPECIAL_WORKING' | 'SPECIAL_NON_WORKING' | 'REGULAR';

export interface PayrollSettings {
  regularHoursPerDay: number;   // Default: 8
  overtimeMultiplier: number;   // Default: 1.25
  nightDiffMultiplier: number;  // Default: 0.10 (10% between 10 PM - 6 AM)
  deductionMode: 'SPLIT_50_50' | 'SECOND_CUTOFF';
  allowancesAreTaxable?: boolean; // Default: false (Non-taxable / De Minimis)
}

export interface DtrInput {
  id: string;
  siteId: string;
  siteName: string;
  shiftStart: Date;
  shiftEnd: Date;
  isRestDay: boolean;
  breakMinutes?: number;
  payOvertime?: boolean; // false while overtime is pending or rejected
  dailyRate: string;            // e.g., "645.00"
  ecolaDaily: string;           // e.g., "0.00"
  isMinimumWage: boolean;
}

export interface AllowanceInput {
  id: string;
  label: string;
  frequency: 'PER_CUTOFF' | 'PER_SHIFT';
  amount: string;
}

export interface AllowanceResult {
  id: string;
  label: string;
  frequency: 'PER_CUTOFF' | 'PER_SHIFT';
  unitAmount: string;
  multiplier: number;
  totalAmount: string;
}

export interface ShiftPayResult {
  dtrId: string;
  siteId: string;
  siteName: string;
  dateLabel: string;
  regularHours: string;
  overtimeHours: string;
  nightDiffHours: string;
  regularPay: string;
  overtimePay: string;
  nightDiffPay: string;
  ecolaPay: string;
  totalShiftPay: string;
}

export const DEFAULT_PAYROLL_SETTINGS: PayrollSettings = {
  regularHoursPerDay: 8,
  overtimeMultiplier: 1.25,
  nightDiffMultiplier: 0.10,
  deductionMode: 'SPLIT_50_50',
  allowancesAreTaxable: false,
};
