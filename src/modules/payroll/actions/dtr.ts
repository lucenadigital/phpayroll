'use server';

import { revalidatePath } from 'next/cache';
import { and, desc, eq, lte } from 'drizzle-orm';
import { z } from 'zod';
import { db, dtrEntries, siteRateCards } from '../db';
import { getOrCreateDefaultOrg } from '../db/bootstrap';

const dtrSchema = z.object({
  employeeId: z.string().uuid(),
  siteId: z.string().uuid(),
  shiftStart: z.string().min(10),
  shiftEnd: z.string().min(10),
  isRestDay: z.boolean().default(false),
});

export async function createDtrEntry(formData: FormData) {
  const org = await getOrCreateDefaultOrg();
  const parsed = dtrSchema.parse({
    employeeId: formData.get('employeeId'),
    siteId: formData.get('siteId'),
    shiftStart: formData.get('shiftStart'),
    shiftEnd: formData.get('shiftEnd'),
    isRestDay: formData.get('isRestDay') === 'on',
  });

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


  await db.insert(dtrEntries).values({
    organizationId: org.id,
    employeeId: parsed.employeeId,
    siteId: parsed.siteId,
    shiftStart: startDateObj,
    shiftEnd: endDateObj,
    isRestDay: parsed.isRestDay,
    appliedDailyRate: rateCard.dailyRate,
    appliedEcolaDaily: rateCard.ecolaDaily,
    status: 'APPROVED',
  });

  revalidatePath('/dtr');
  revalidatePath('/payroll');
}

export async function toggleDtrStatus(id: string, current: 'DRAFT' | 'APPROVED') {
  const next = current === 'APPROVED' ? 'DRAFT' : 'APPROVED';
  await db.update(dtrEntries).set({ status: next }).where(eq(dtrEntries.id, id));
  revalidatePath('/dtr');
  revalidatePath('/payroll');
}

export async function deleteDtrEntry(id: string) {
  await db.delete(dtrEntries).where(eq(dtrEntries.id, id));
  revalidatePath('/dtr');
  revalidatePath('/payroll');
}
