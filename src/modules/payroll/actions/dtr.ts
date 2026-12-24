'use server';

import { revalidatePath } from 'next/cache';
import { and, gte, desc, eq, gt, lt, lte } from 'drizzle-orm';
import { z } from 'zod';
import { db, dtrEntries, leaveEntries, siteRateCards, employees, clientSites } from '../db';
import { getOrCreateDefaultOrg } from '../db/bootstrap';
import { requireRole } from '../auth/session';

const dtrSchema = z.object({
  employeeId: z.string().uuid(),
  siteId: z.string().uuid(),
  shiftStart: z.string().min(10),
  shiftEnd: z.string().min(10),
  isRestDay: z.boolean().default(false),
});

export async function createDtrEntry(formData: FormData) {
  await requireRole(['ADMIN', 'ACCOUNTANT', 'TIMEKEEPER']);
  const org = await getOrCreateDefaultOrg();
  const parsed = dtrSchema.parse({
    employeeId: formData.get('employeeId'),
    siteId: formData.get('siteId'),
    shiftStart: formData.get('shiftStart'),
    shiftEnd: formData.get('shiftEnd'),
    isRestDay: formData.get('isRestDay') === 'on',
  });

  // Verify both employee and site belong to the caller's organization
  const [emp] = await db
    .select({ id: employees.id, separatedOn: employees.separatedOn, restDays: employees.restDays })
    .from(employees)
    .where(and(eq(employees.id, parsed.employeeId), eq(employees.organizationId, org.id)))
    .limit(1);

  const [site] = await db
    .select({ id: clientSites.id })
    .from(clientSites)
    .where(and(eq(clientSites.id, parsed.siteId), eq(clientSites.organizationId, org.id)))
    .limit(1);

  if (!emp || !site) {
    throw new Error('Selected employee or site does not belong to your organization.');
  }

  // Interpret datetime-local input in Asia/Manila (+08:00)
  const startDateObj = new Date(`${parsed.shiftStart}:00+08:00`);
  const endDateObj = new Date(`${parsed.shiftEnd}:00+08:00`);
  const dutyDateStr = parsed.shiftStart.slice(0, 10);

  // 1. Lookup active Rate Card on or before the duty date
  let [rateCard] = await db
    .select()
    .from(siteRateCards)
    .where(and(eq(siteRateCards.siteId, parsed.siteId), lte(siteRateCards.effectiveDate, dutyDateStr)))
    .orderBy(desc(siteRateCards.effectiveDate))
    .limit(1);

  // 2. Fallback to earliest Rate Card for that site if shift date precedes initial effectiveDate
  if (!rateCard) {
    [rateCard] = await db
      .select()
      .from(siteRateCards)
      .where(eq(siteRateCards.siteId, parsed.siteId))
      .orderBy(siteRateCards.effectiveDate)
      .limit(1);
  }

  if (!rateCard) {
    throw new Error('This site has no Rate Card configured yet.');
  }

  const rawBreak = String(formData.get('breakMinutes') ?? '').trim();
  const breakMinutes = rawBreak === '' ? (org.businessType === 'BUSINESS' ? 60 : 0) : Number(rawBreak);
  const workedMinutes = (endDateObj.getTime() - startDateObj.getTime()) / 60_000 - breakMinutes;
  if (!Number.isInteger(breakMinutes) || breakMinutes < 0 || !(workedMinutes > 0) || workedMinutes > 24 * 60) {
    return {
      error:
        endDateObj <= startDateObj
          ? 'Time out must be after time in. For an overnight shift, set the time out to the next day.'
          : 'Check the unpaid break and shift length (maximum 24 hours).',
    };
  }
  const needsApproval =
    org.businessType === 'BUSINESS' && workedMinutes > Number(org.regularHoursPerDay) * 60;

  if (emp.separatedOn && dutyDateStr > emp.separatedOn) {
    return { error: `This employee's last working day was ${emp.separatedOn}.` };
  }

  const [onLeave] = await db
    .select({ id: leaveEntries.id })
    .from(leaveEntries)
    .where(and(
      eq(leaveEntries.employeeId, parsed.employeeId),
      lte(leaveEntries.startDate, dutyDateStr),
      gte(leaveEntries.endDate, dutyDateStr)
    ))
    .limit(1);
  if (onLeave) return { error: 'This employee is on leave that day. Delete the leave first.' };

  // Reject a shift that overlaps one already logged for this employee
  const [overlap] = await db
    .select({ id: dtrEntries.id })
    .from(dtrEntries)
    .where(
      and(
        eq(dtrEntries.organizationId, org.id),
        eq(dtrEntries.employeeId, parsed.employeeId),
        lt(dtrEntries.shiftStart, endDateObj),
        gt(dtrEntries.shiftEnd, startDateObj)
      )
    )
    .limit(1);

  if (overlap) {
    return { error: 'This employee already has a shift during that time.' };
  }

  const weekday = new Date(`${dutyDateStr}T00:00:00Z`).getUTCDay();
  const onRestDay = emp.restDays.split(',').includes(String(weekday));

  await db.insert(dtrEntries).values({
    breakMinutes,
    otStatus: needsApproval ? 'PENDING' : 'APPROVED',
    organizationId: org.id,
    employeeId: parsed.employeeId,
    siteId: parsed.siteId,
    shiftStart: startDateObj,
    shiftEnd: endDateObj,
    isRestDay: parsed.isRestDay || onRestDay,
    appliedDailyRate: rateCard.dailyRate,
    appliedEcolaDaily: rateCard.ecolaDaily,
    status: 'APPROVED',
  });

  revalidatePath('/dtr');
  revalidatePath('/payroll');
}

export async function toggleDtrStatus(id: string, current: 'DRAFT' | 'APPROVED') {
  await requireRole(['ADMIN', 'ACCOUNTANT', 'TIMEKEEPER']);
  const org = await getOrCreateDefaultOrg();
  const next = current === 'APPROVED' ? 'DRAFT' : 'APPROVED';

  await db
    .update(dtrEntries)
    .set({ status: next })
    .where(and(eq(dtrEntries.id, id), eq(dtrEntries.organizationId, org.id)));

  revalidatePath('/dtr');
  revalidatePath('/payroll');
}

export async function deleteDtrEntry(id: string) {
  await requireRole(['ADMIN', 'ACCOUNTANT', 'TIMEKEEPER']);
  const org = await getOrCreateDefaultOrg();

  await db
    .delete(dtrEntries)
    .where(and(eq(dtrEntries.id, id), eq(dtrEntries.organizationId, org.id)));

  revalidatePath('/dtr');
  revalidatePath('/payroll');
}

export async function decideOvertime(id: string, decision: 'APPROVED' | 'REJECTED') {
  const user = await requireRole(['ADMIN', 'ACCOUNTANT']);
  if (decision !== 'APPROVED' && decision !== 'REJECTED') throw new Error('Invalid decision.');
  await db
    .update(dtrEntries)
    .set({ otStatus: decision })
    .where(and(eq(dtrEntries.id, id), eq(dtrEntries.organizationId, user.organizationId)));
  revalidatePath('/dtr');
  revalidatePath('/payroll');
}
