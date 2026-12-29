import {
  pgTable, pgEnum, uuid, varchar, text, boolean,
  integer, decimal, date, timestamp, jsonb, uniqueIndex, index
} from 'drizzle-orm/pg-core';

export interface SampleData {
  companies: Record<string, string>;
  sites: Record<string, string>;
  employees: Record<string, string>;
  dtrIds: string[];
}

// --- ENUMS ---
export const planTierEnum = pgEnum('plan_tier', ['FREE', 'PRO']);
export const userRoleEnum = pgEnum('user_role', ['ADMIN', 'ACCOUNTANT', 'TIMEKEEPER', 'EMPLOYEE']);
export const shiftTypeEnum = pgEnum('shift_type', ['DAY_8', 'NIGHT_8', 'DAY_12', 'NIGHT_12']);
export const holidayTypeEnum = pgEnum('holiday_type', ['SPECIAL_WORKING', 'SPECIAL_NON_WORKING', 'REGULAR']);
export const deductionTypeEnum = pgEnum('deduction_type', ['ONE_TIME', 'INSTALLMENT']);
export const dtrStatusEnum = pgEnum('dtr_status', ['DRAFT', 'APPROVED']);
export const deductionModeEnum = pgEnum('deduction_mode', ['SPLIT_50_50', 'SECOND_CUTOFF']);
export const payrollStatusEnum = pgEnum('payroll_status', ['DRAFT', 'LOCKED']);
export const allowanceFrequencyEnum = pgEnum('allowance_frequency', ['PER_CUTOFF', 'PER_SHIFT']);

export const businessTypeEnum = pgEnum('business_type', ['AGENCY', 'BUSINESS']);

// --- 1. MULTI-TENANT WORKSPACE & GLOBAL SETTINGS ---
export const organizations = pgTable('organizations', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  businessType: businessTypeEnum('business_type').default('AGENCY').notNull(),
  planTier: planTierEnum('plan_tier').default('FREE').notNull(), // FREE vs PRO (selfies/NFC)
  regularHoursPerDay: decimal('regular_hours_per_day', { precision: 4, scale: 2 }).default('8.00').notNull(),
  defaultShiftHours: decimal('default_shift_hours', { precision: 4, scale: 2 }).default('12.00').notNull(),
  overtimeMultiplier: decimal('overtime_multiplier', { precision: 5, scale: 4 }).default('1.2500').notNull(),
  nightDiffMultiplier: decimal('night_diff_multiplier', { precision: 5, scale: 4 }).default('0.1000').notNull(),
  gracePeriodMins: integer('grace_period_mins').default(0).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  address: varchar('address', { length: 255 }), // printed on payslips and SOA
  trialVisitor: varchar('trial_visitor', { length: 64 }), // hashed, for the trial limit
  isTrial: boolean('is_trial').default(false).notNull(),
  trialExpiresAt: timestamp('trial_expires_at', { withTimezone: true }),
  deleteAfter: timestamp('delete_after', { withTimezone: true }), // account deletion requested by its admin
  sampleData: jsonb('sample_data').$type<SampleData>(), // what the trial was seeded with
  brandTheme: varchar('brand_theme', { length: 30 }).default('navy').notNull(),
  allowancesAreTaxable: boolean('allowances_are_taxable').default(false).notNull(),
  adminFeeRate: decimal('admin_fee_rate', { precision: 5, scale: 4 }).default('0.1500').notNull(), // 15% PADPAO / DO 150-16 default
  vatRate: decimal('vat_rate', { precision: 5, scale: 4 }).default('0.1200').notNull(),           // 12% Philippine VAT
  vatOnTotalContract: boolean('vat_on_total_contract').default(false).notNull(),  
});

// --- 2. CONFIGURABLE HOLIDAY CALENDAR ---
export const holidayCalendar = pgTable('holiday_calendar', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
  holidayDate: date('holiday_date').notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  holidayType: holidayTypeEnum('holiday_type').notNull(),
}, (t) => [
  uniqueIndex('idx_org_holiday_date').on(t.organizationId, t.holidayDate),
]);

// --- 3. CLIENT COMPANIES, SITES & RATE CARDS (Store A vs Store B) ---
export const clientCompanies = pgTable('client_companies', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  address: text('address'),
  tin: varchar('tin', { length: 50 }),
  isActive: boolean('is_active').default(true).notNull(),
});

export const clientSites = pgTable('client_sites', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
  companyId: uuid('company_id').references(() => clientCompanies.id, { onDelete: 'restrict' }).notNull(),
  siteName: varchar('site_name', { length: 255 }).notNull(),
  requiredStaffPerShift: integer('required_staff_per_shift').default(1).notNull(),
  requiresReliever: boolean('requires_reliever').default(true).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
});

export const siteRateCards = pgTable('site_rate_cards', {
  id: uuid('id').defaultRandom().primaryKey(),
  siteId: uuid('site_id').references(() => clientSites.id, { onDelete: 'cascade' }).notNull(),
  effectiveDate: date('effective_date').notNull(),
  dailyRate: decimal('daily_rate', { precision: 10, scale: 2 }).notNull(), // e.g., 645.00
  ecolaDaily: decimal('ecola_daily', { precision: 10, scale: 2 }).default('0.00').notNull(),
  isMinimumWage: boolean('is_minimum_wage').default(true).notNull(), // Controls BIR MWE tax exemption
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  uniqueIndex('idx_site_effective_date').on(t.siteId, t.effectiveDate),
]);

// --- 4. EMPLOYEES / GUARDS & CUSTOM DEDUCTIONS ---
export const employees = pgTable('employees', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
  userId: uuid('user_id'), // Auth-ready nullable link for Phase 2 login
  employeeCode: varchar('employee_code', { length: 50 }).notNull(),
  firstName: varchar('first_name', { length: 100 }).notNull(),
  lastName: varchar('last_name', { length: 100 }).notNull(),
  sssNo: varchar('sss_no', { length: 30 }),
  philhealthNo: varchar('philhealth_no', { length: 30 }),
  pagibigNo: varchar('pagibig_no', { length: 30 }),
  tin: varchar('tin', { length: 30 }),
  isActive: boolean('is_active').default(true).notNull(),
  dateHired: date('date_hired'),
  employmentStatus: varchar('employment_status', { length: 20 }).default('ACTIVE').notNull(),
  pinHash: text('pin_hash'), // kiosk and guard PIN
  separatedOn: date('separated_on'), // last working day
  restDays: varchar('rest_days', { length: 20 }).default('0').notNull(), // weekdays, 0 = Sunday
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  uniqueIndex('idx_org_employee_code').on(t.organizationId, t.employeeCode),
]);

export const employeeDeductions = pgTable('employee_deductions', {
  id: uuid('id').defaultRandom().primaryKey(),
  employeeId: uuid('employee_id').references(() => employees.id, { onDelete: 'cascade' }).notNull(),
  label: varchar('label', { length: 150 }).notNull(), // e.g., "Vale / Cash Advance", "Uniform Installment"
  deductionType: deductionTypeEnum('deduction_type').notNull(),
  amountPerCutoff: decimal('amount_per_cutoff', { precision: 10, scale: 2 }).notNull(),
  remainingBalance: decimal('remaining_balance', { precision: 10, scale: 2 }).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
});

export const employeeAllowances = pgTable('employee_allowances', {
  id: uuid('id').defaultRandom().primaryKey(),
  employeeId: uuid('employee_id').references(() => employees.id, { onDelete: 'cascade' }).notNull(),
  label: varchar('label', { length: 150 }).notNull(), // e.g., "Load Allowance", "Gas Allowance"
  frequency: allowanceFrequencyEnum('frequency').default('PER_CUTOFF').notNull(),
  amount: decimal('amount', { precision: 10, scale: 2 }).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
});

// --- 5. DTR ENTRIES (Clean Plugin Boundary for Attendance) ---
export const dtrEntries = pgTable('dtr_entries', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
  employeeId: uuid('employee_id').references(() => employees.id, { onDelete: 'restrict' }).notNull(),
  siteId: uuid('site_id').references(() => clientSites.id, { onDelete: 'restrict' }).notNull(),
  shiftStart: timestamp('shift_start', { withTimezone: true }).notNull(), // Exact start (enables midnight split!)
  shiftEnd: timestamp('shift_end', { withTimezone: true }).notNull(),     // Exact end
  isRestDay: boolean('is_rest_day').default(false).notNull(),
  breakMinutes: integer('break_minutes').default(0).notNull(), // unpaid
  otStatus: varchar('ot_status', { length: 10 }).$type<'APPROVED' | 'PENDING' | 'REJECTED'>().default('APPROVED').notNull(),
  appliedDailyRate: decimal('applied_daily_rate', { precision: 10, scale: 2 }).notNull(), // Rate snapshot
  appliedEcolaDaily: decimal('applied_ecola_daily', { precision: 10, scale: 2 }).default('0.00').notNull(),
  status: dtrStatusEnum('status').default('DRAFT').notNull(),
}, (t) => [
  index('idx_dtr_emp_start').on(t.employeeId, t.shiftStart),
]);

// --- 6. PAYROLL RUNS & DOLE PAYSLIPS (With _ee & _er Client-Billing Shares) ---
export const payrollRuns = pgTable('payroll_runs', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
  cutoffStart: date('cutoff_start').notNull(),
  cutoffEnd: date('cutoff_end').notNull(),
  payDate: date('pay_date').notNull(),
  deductionMode: deductionModeEnum('deduction_mode').default('SPLIT_50_50').notNull(),
  status: payrollStatusEnum('status').default('DRAFT').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const payslips = pgTable('payslips', {
  id: uuid('id').defaultRandom().primaryKey(),
  payrollRunId: uuid('payroll_run_id').references(() => payrollRuns.id, { onDelete: 'cascade' }).notNull(),
  employeeId: uuid('employee_id').references(() => employees.id, { onDelete: 'restrict' }).notNull(),
  siteBreakdownJson: jsonb('site_breakdown_json').notNull(), // Itemized Store A vs Store B hours & pay
  grossPay: decimal('gross_pay', { precision: 12, scale: 2 }).notNull(),
  // Employee Shares (Deducted from Guard)
  sssEe: decimal('sss_ee', { precision: 10, scale: 2 }).default('0.00').notNull(),
  philhealthEe: decimal('philhealth_ee', { precision: 10, scale: 2 }).default('0.00').notNull(),
  pagibigEe: decimal('pagibig_ee', { precision: 10, scale: 2 }).default('0.00').notNull(),
  withholdingTax: decimal('withholding_tax', { precision: 10, scale: 2 }).default('0.00').notNull(),
  customDeductions: decimal('custom_deductions', { precision: 10, scale: 2 }).default('0.00').notNull(),
  netPay: decimal('net_pay', { precision: 12, scale: 2 }).notNull(),
  // Employer Shares (Saved for Phase 2 Client Billing!)
  sssEr: decimal('sss_er', { precision: 10, scale: 2 }).default('0.00').notNull(),
  ecEr: decimal('ec_er', { precision: 10, scale: 2 }).default('0.00').notNull(),
  philhealthEr: decimal('philhealth_er', { precision: 10, scale: 2 }).default('0.00').notNull(),
  pagibigEr: decimal('pagibig_er', { precision: 10, scale: 2 }).default('0.00').notNull(),
  integrityHash: varchar('integrity_hash', { length: 64 }).notNull(), // SHA-256 tamper check
  allowanceBreakdownJson: jsonb('allowance_breakdown_json').default([]).notNull(),
  totalAllowances: decimal('total_allowances', { precision: 10, scale: 2 }).default('0.00').notNull(),
});

// --- AUTH: USERS & SESSIONS (Multi-Tenant Role-Based Access) ---
export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
  email: varchar('email', { length: 255 }).unique().notNull(),
  fullName: varchar('full_name', { length: 150 }).notNull(),
  passwordHash: text('password_hash').notNull(),
  emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
  failedAttempts: integer('failed_attempts').default(0).notNull(),
  lockedUntil: timestamp('locked_until', { withTimezone: true }),
  role: userRoleEnum('role').default('EMPLOYEE').notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const sessions = pgTable('sessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  tokenHash: varchar('token_hash', { length: 64 }).unique().notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const leaveEntries = pgTable('leave_entries', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
  employeeId: uuid('employee_id').references(() => employees.id, { onDelete: 'cascade' }).notNull(),
  leaveType: varchar('leave_type', { length: 60 }).notNull(),
  paid: boolean('paid').default(true).notNull(),
  startDate: date('start_date').notNull(),
  endDate: date('end_date').notNull(),
});

export const devices = pgTable('devices', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
  siteId: uuid('site_id').references(() => clientSites.id, { onDelete: 'cascade' }).notNull(),
  name: varchar('name', { length: 100 }).notNull(),
  codeHash: varchar('code_hash', { length: 64 }).notNull(),
  codeExpiresAt: timestamp('code_expires_at', { withTimezone: true }).notNull(),
  tokenHash: varchar('token_hash', { length: 64 }).unique(),
  publicKey: jsonb('public_key'), // signature check, used when device sync is added
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// Single-use links for email verification and password reset (only the hash is stored)
export const authTokens = pgTable('auth_tokens', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  purpose: varchar('purpose', { length: 10 }).$type<'VERIFY' | 'RESET'>().notNull(),
  tokenHash: varchar('token_hash', { length: 64 }).unique().notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
