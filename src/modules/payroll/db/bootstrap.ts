import { connection } from 'next/server';
import { db, organizations } from './index';

export async function getOrCreateDefaultOrg() {
  await connection(); // Tells Next.js 16 this query runs dynamically at request time

  const existing = await db.select().from(organizations).limit(1);
  if (existing.length > 0) return existing[0];

  const [created] = await db
    .insert(organizations)
    .values({
      name: 'Quezon Sentinel Security Services Inc.',
      planTier: 'FREE',
      regularHoursPerDay: '8.00',
      defaultShiftHours: '12.00',
      overtimeMultiplier: '1.2500',
      nightDiffMultiplier: '0.1000',
      gracePeriodMins: 10,
    })
    .returning();

  return created;
}
