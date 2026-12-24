import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { db, organizations, users } from './index';
import { getCurrentUser } from '../auth/session';

export async function getOrCreateDefaultOrg() {
  const user = await getCurrentUser();

  if (user) {
    const [org] = await db
      .select()
      .from(organizations)
      .where(eq(organizations.id, user.organizationId))
      .limit(1);

    if (!org) {
      redirect('/login');
    }

    return org;
  }

  // Only allow creating a default org during initial first-time setup (0 users in DB)
  const existingUsers = await db.select({ id: users.id }).from(users).limit(1);
  if (existingUsers.length > 0) {
    redirect('/login');
  }

  const [created] = await db
    .insert(organizations)
    .values({
      name: 'Quezon Sentinel Security Services Inc.',
      planTier: 'FREE',
      regularHoursPerDay: '8.00',
      defaultShiftHours: '12.00',
      overtimeMultiplier: '1.2500',
      nightDiffMultiplier: '0.1000',
      gracePeriodMins: 0,
    })
    .returning();

  return created;
}
