// Server only: what a paired device may know about staff (no government ID numbers)
import { and, eq } from 'drizzle-orm';
import { db, employees } from '@/modules/payroll/db';

export async function deviceRoster(orgId: string) {
  const staff = await db.select().from(employees)
    .where(and(eq(employees.organizationId, orgId), eq(employees.isActive, true)));
  return staff.map((e) => ({
    id: e.id, organizationId: orgId, employeeCode: e.employeeCode, firstName: e.firstName, lastName: e.lastName,
    pinHash: e.pinHash, isActive: true, employmentStatus: e.employmentStatus, restDays: e.restDays,
  }));
}
