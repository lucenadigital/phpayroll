'use server';

import { revalidatePath } from 'next/cache';
import { and, eq, inArray, ne } from 'drizzle-orm';
import { z } from 'zod';
import { db, employees, employeeDeductions, employeeAllowances } from '../db';
import { getOrCreateDefaultOrg } from '../db/bootstrap';
import { requireRole } from '../auth/session';

const employeeSchema = z.object({
  employeeCode: z.string().min(1, 'Employee ID code is required'),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  sssNo: z.string().optional(),
  philhealthNo: z.string().optional(),
  pagibigNo: z.string().optional(),
  tin: z.string().optional(),
});

const deductionSchema = z.object({
  employeeId: z.string().uuid(),
  label: z.string().min(2, 'Label is required'),
  deductionType: z.enum(['ONE_TIME', 'INSTALLMENT']),
  amountPerCutoff: z.string().regex(/^\d+(\.\d{1,2})?$/, 'Invalid amount'),
  totalBalance: z.string().regex(/^\d+(\.\d{1,2})?$/, 'Invalid amount'),
});

const allowanceSchema = z.object({
  employeeId: z.string().uuid(),
  label: z.string().min(2, 'Allowance label is required'),
  frequency: z.enum(['PER_CUTOFF', 'PER_SHIFT']),
  amount: z.string().regex(/^\d+(\.\d{1,2})?$/, 'Invalid amount'),
});

async function assertEmployeeInOrg(employeeId: string, organizationId: string) {
  const [emp] = await db
    .select({ id: employees.id })
    .from(employees)
    .where(and(eq(employees.id, employeeId), eq(employees.organizationId, organizationId)))
    .limit(1);

  if (!emp) {
    throw new Error('Employee not found in your organization.');
  }
}

export async function createEmployee(formData: FormData) {
  await requireRole(['ADMIN', 'ACCOUNTANT']);
  const org = await getOrCreateDefaultOrg();
  const parsed = employeeSchema.parse({
    employeeCode: formData.get('employeeCode'),
    firstName: formData.get('firstName'),
    lastName: formData.get('lastName'),
    sssNo: formData.get('sssNo') || '',
    philhealthNo: formData.get('philhealthNo') || '',
    pagibigNo: formData.get('pagibigNo') || '',
    tin: formData.get('tin') || '',
  });

  const [duplicate] = await db
    .select({ id: employees.id })
    .from(employees)
    .where(and(eq(employees.organizationId, org.id), eq(employees.employeeCode, parsed.employeeCode)))
    .limit(1);

  if (duplicate) {
    return { error: `Employee ID ${parsed.employeeCode} is already used in your company.` };
  }

  await db.insert(employees).values({
    organizationId: org.id,
    ...parsed,
  });

  revalidatePath('/employees');
}

export async function addEmployeeDeduction(formData: FormData) {
  await requireRole(['ADMIN', 'ACCOUNTANT']);
  const org = await getOrCreateDefaultOrg();
  const type = (formData.get('deductionType') as 'ONE_TIME' | 'INSTALLMENT') || 'ONE_TIME';
  const amount = String(formData.get('amountPerCutoff') || '0');
  const total = type === 'ONE_TIME' ? amount : String(formData.get('totalBalance') || amount);

  const parsed = deductionSchema.parse({
    employeeId: formData.get('employeeId'),
    label: formData.get('label'),
    deductionType: type,
    amountPerCutoff: amount,
    totalBalance: total,
  });

  await assertEmployeeInOrg(parsed.employeeId, org.id);

  await db.insert(employeeDeductions).values({
    employeeId: parsed.employeeId,
    label: parsed.label,
    deductionType: parsed.deductionType,
    amountPerCutoff: parsed.amountPerCutoff,
    remainingBalance: parsed.totalBalance,
  });

  revalidatePath('/employees');
}

export async function removeEmployeeDeduction(deductionId: string) {
  await requireRole(['ADMIN', 'ACCOUNTANT']);
  const org = await getOrCreateDefaultOrg();
  const orgEmployeeIds = db
    .select({ id: employees.id })
    .from(employees)
    .where(eq(employees.organizationId, org.id));

  await db
    .update(employeeDeductions)
    .set({ isActive: false })
    .where(and(eq(employeeDeductions.id, deductionId), inArray(employeeDeductions.employeeId, orgEmployeeIds)));

  revalidatePath('/employees');
  revalidatePath('/payroll');
}

export async function addEmployeeAllowance(formData: FormData) {
  await requireRole(['ADMIN', 'ACCOUNTANT']);
  const org = await getOrCreateDefaultOrg();
  const parsed = allowanceSchema.parse({
    employeeId: formData.get('employeeId'),
    label: formData.get('label'),
    frequency: formData.get('frequency') || 'PER_CUTOFF',
    amount: String(formData.get('amount') || '0'),
  });

  await assertEmployeeInOrg(parsed.employeeId, org.id);

  await db.insert(employeeAllowances).values({
    employeeId: parsed.employeeId,
    label: parsed.label,
    frequency: parsed.frequency,
    amount: parsed.amount,
  });

  revalidatePath('/employees');
  revalidatePath('/payroll');
}

export async function removeEmployeeAllowance(allowanceId: string) {
  await requireRole(['ADMIN', 'ACCOUNTANT']);
  const org = await getOrCreateDefaultOrg();
  const orgEmployeeIds = db
    .select({ id: employees.id })
    .from(employees)
    .where(eq(employees.organizationId, org.id));

  await db
    .update(employeeAllowances)
    .set({ isActive: false })
    .where(and(eq(employeeAllowances.id, allowanceId), inArray(employeeAllowances.employeeId, orgEmployeeIds)));

  revalidatePath('/employees');
  revalidatePath('/payroll');
}

const updateSchema = employeeSchema.extend({
  id: z.string().uuid(),
  dateHired: z.string(),
  employmentStatus: z.enum(['ACTIVE', 'RESIGNED', 'TERMINATED', 'CONTRACT_ENDED']),
  separatedOn: z.string(),
});

export async function updateEmployee(formData: FormData) {
  const user = await requireRole(['ADMIN', 'ACCOUNTANT']);
  const parsed = updateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: 'Please fill in the ID code, first name and last name.' };
  const { id, dateHired, separatedOn, ...data } = parsed.data;
  const left = data.employmentStatus !== 'ACTIVE';
  if (left && !separatedOn) return { error: 'Enter the last working day.' };

  const [duplicate] = await db
    .select({ id: employees.id })
    .from(employees)
    .where(and(eq(employees.organizationId, user.organizationId), eq(employees.employeeCode, data.employeeCode), ne(employees.id, id)))
    .limit(1);
  if (duplicate) return { error: `Employee ID ${data.employeeCode} is already used in your company.` };

  await db
    .update(employees)
    .set({ ...data, restDays: formData.getAll('restDays').join(','), dateHired: dateHired || null, separatedOn: left ? separatedOn : null, isActive: !left })
    .where(and(eq(employees.id, id), eq(employees.organizationId, user.organizationId)));

  revalidatePath('/employees');
  revalidatePath('/dtr');
  revalidatePath('/payroll');
}
