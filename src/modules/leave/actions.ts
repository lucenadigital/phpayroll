'use server';

import { revalidatePath } from 'next/cache';
import { and, eq, gte, lte } from 'drizzle-orm';
import { z } from 'zod';
import { db, dtrEntries, employees, leaveEntries } from '../payroll/db';
import { requireRole } from '../payroll/auth/session';

const schema = z.object({
  employeeId: z.string().uuid(),
  leaveType: z.string().trim().min(2).max(60),
  startDate: z.string().date(),
  endDate: z.string().date(),
});

export async function addLeave(formData: FormData) {
  const user = await requireRole(['ADMIN', 'ACCOUNTANT']);
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: 'Choose an employee, leave type and both dates.' };
  const data = parsed.data;
  if (data.endDate < data.startDate) return { error: 'The end date is before the start date.' };

  const [emp] = await db
    .select({ id: employees.id })
    .from(employees)
    .where(and(eq(employees.id, data.employeeId), eq(employees.organizationId, user.organizationId)));
  if (!emp) return { error: 'Employee not found.' };

  const [overlap] = await db
    .select({ id: leaveEntries.id })
    .from(leaveEntries)
    .where(and(eq(leaveEntries.employeeId, emp.id), lte(leaveEntries.startDate, data.endDate), gte(leaveEntries.endDate, data.startDate)));
  if (overlap) return { error: 'This employee already has leave on those dates.' };

  const [shift] = await db
    .select({ id: dtrEntries.id })
    .from(dtrEntries)
    .where(and(
      eq(dtrEntries.employeeId, emp.id),
      gte(dtrEntries.shiftStart, new Date(`${data.startDate}T00:00:00+08:00`)),
      lte(dtrEntries.shiftStart, new Date(`${data.endDate}T23:59:59+08:00`))
    ))
    .limit(1);
  if (shift) return { error: 'There is a shift on those dates in DTR. Delete it first, or choose other dates.' };

  const paid = formData.get('paid') === 'on' && data.leaveType.toLowerCase() !== 'maternity';
  await db.insert(leaveEntries).values({ ...data, paid, organizationId: user.organizationId });
  revalidatePath('/leave');
  revalidatePath('/payroll');
}

export async function deleteLeave(id: string) {
  const user = await requireRole(['ADMIN', 'ACCOUNTANT']);
  await db.delete(leaveEntries).where(and(eq(leaveEntries.id, id), eq(leaveEntries.organizationId, user.organizationId)));
  revalidatePath('/leave');
  revalidatePath('/payroll');
}
