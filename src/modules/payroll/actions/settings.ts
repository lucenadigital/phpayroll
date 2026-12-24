'use server';

import { revalidatePath } from 'next/cache';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, organizations, holidayCalendar } from '../db';
import { getOrCreateDefaultOrg } from '../db/bootstrap';
import { PH_HOLIDAYS_2026_2027 } from '@/data/ph-holidays';

const orgSettingsSchema = z.object({
  name: z.string().min(2),
  brandTheme: z.string().default('navy'),
  regularHoursPerDay: z.string().regex(/^\d+(\.\d{1,2})?$/),
  defaultShiftHours: z.string().regex(/^\d+(\.\d{1,2})?$/),
  overtimeMultiplier: z.string().regex(/^\d+(\.\d{1,4})?$/),
  nightDiffMultiplier: z.string().regex(/^\d+(\.\d{1,4})?$/),
  gracePeriodMins: z.coerce.number().int().min(0).max(60),
  allowancesAreTaxable: z.boolean(),
});

const holidaySchema = z.object({
  holidayDate: z.string().min(10),
  name: z.string().min(2),
  holidayType: z.enum(['SPECIAL_WORKING', 'SPECIAL_NON_WORKING', 'REGULAR']),
});

export async function updateOrgSettings(formData: FormData) {
  const org = await getOrCreateDefaultOrg();
  const parsed = orgSettingsSchema.parse({
    name: formData.get('name'),
    brandTheme: formData.get('brandTheme') || 'navy',
    regularHoursPerDay: formData.get('regularHoursPerDay'),
    defaultShiftHours: formData.get('defaultShiftHours'),
    overtimeMultiplier: formData.get('overtimeMultiplier'),
    nightDiffMultiplier: formData.get('nightDiffMultiplier'),
    gracePeriodMins: formData.get('gracePeriodMins'),
    allowancesAreTaxable: formData.get('allowancesAreTaxable') === 'on',
  });

  await db.update(organizations).set(parsed).where(eq(organizations.id, org.id));
  revalidatePath('/settings');
  revalidatePath('/payroll');
  revalidatePath('/', 'layout'); // Refreshes the header brand theme immediately
}

export async function addHoliday(formData: FormData) {
  const org = await getOrCreateDefaultOrg();
  const parsed = holidaySchema.parse({
    holidayDate: formData.get('holidayDate'),
    name: formData.get('name'),
    holidayType: formData.get('holidayType'),
  });

  await db.insert(holidayCalendar).values({
    organizationId: org.id,
    ...parsed,
  });

  revalidatePath('/settings');
  revalidatePath('/payroll');
}

export async function deleteHoliday(id: string) {
  await db.delete(holidayCalendar).where(eq(holidayCalendar.id, id));
  revalidatePath('/settings');
  revalidatePath('/payroll');
}

export async function loadDefaultPhHolidays() {
  const org = await getOrCreateDefaultOrg();

  await db
    .insert(holidayCalendar)
    .values(
      PH_HOLIDAYS_2026_2027.map((h) => ({
        organizationId: org.id,
        holidayDate: h.holidayDate,
        name: h.name,
        holidayType: h.holidayType,
      }))
    )
    .onConflictDoNothing();

  revalidatePath('/settings');
  revalidatePath('/payroll');
}
