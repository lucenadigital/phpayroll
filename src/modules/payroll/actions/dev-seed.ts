'use server';

import { revalidatePath } from 'next/cache';
import { eq, inArray } from 'drizzle-orm';
import {
  db,
  clientCompanies,
  clientSites,
  siteRateCards,
  employees,
  employeeDeductions,
  dtrEntries,
  holidayCalendar,
} from '../db';
import { getOrCreateDefaultOrg } from '../db/bootstrap';
import { requireRole } from '../auth/session';

export interface SeedPayload {
  holidays: { holidayDate: string; name: string; holidayType: 'REGULAR' | 'SPECIAL_NON_WORKING' | 'SPECIAL_WORKING' }[];
  companies: {
    name: string;
    address: string;
    sites: {
      siteName: string;
      dailyRate: string;
      effectiveDate: string;
      requiredStaffPerShift: number;
    }[];
  }[];
  employees: {
    employeeCode: string;
    firstName: string;
    lastName: string;
    sssNo: string;
    philhealthNo: string;
    pagibigNo: string;
    deductions: { label: string; deductionType: 'ONE_TIME' | 'INSTALLMENT'; amountPerCutoff: string; remainingBalance: string }[];
    shifts: { siteName: string; shiftStart: string; shiftEnd: string; isRestDay?: boolean }[];
  }[];
}

function assertNotProduction() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Dev tools are disabled in production.');
  }
}

export async function exportOrgJson(): Promise<string> {
  assertNotProduction();
  await requireRole(['ADMIN']);
  const org = await getOrCreateDefaultOrg();
  const [companies, sites, rates, roster, deds, dtrs, holidays] = await Promise.all([
    db.select().from(clientCompanies).where(eq(clientCompanies.organizationId, org.id)),
    db.select().from(clientSites).where(eq(clientSites.organizationId, org.id)),
    db
      .select()
      .from(siteRateCards)
      .where(
        inArray(
          siteRateCards.siteId,
          db.select({ id: clientSites.id }).from(clientSites).where(eq(clientSites.organizationId, org.id))
        )
      ),
    db.select().from(employees).where(eq(employees.organizationId, org.id)),
    db
      .select()
      .from(employeeDeductions)
      .where(
        inArray(
          employeeDeductions.employeeId,
          db.select({ id: employees.id }).from(employees).where(eq(employees.organizationId, org.id))
        )
      ),
    db.select().from(dtrEntries).where(eq(dtrEntries.organizationId, org.id)),
    db.select().from(holidayCalendar).where(eq(holidayCalendar.organizationId, org.id)),
  ]);

  return JSON.stringify({ exportedAt: new Date().toISOString(), org, companies, sites, rates, roster, deds, dtrs, holidays }, null, 2);
}

export async function importSeedJson(rawJson: string) {
  assertNotProduction();
  await requireRole(['ADMIN']);
  const org = await getOrCreateDefaultOrg();
  const data: SeedPayload = JSON.parse(rawJson);

  for (const h of data.holidays ?? []) {
    await db.insert(holidayCalendar).values({ organizationId: org.id, ...h }).onConflictDoNothing();
  }

  const siteMap = new Map<string, { id: string; dailyRate: string }>();

  for (const comp of data.companies ?? []) {
    const [createdComp] = await db
      .insert(clientCompanies)
      .values({ organizationId: org.id, name: comp.name, address: comp.address })
      .returning();

    for (const s of comp.sites) {
      const [createdSite] = await db
        .insert(clientSites)
        .values({
          organizationId: org.id,
          companyId: createdComp.id,
          siteName: s.siteName,
          requiredStaffPerShift: s.requiredStaffPerShift,
          requiresReliever: true,
        })
        .returning();

      await db.insert(siteRateCards).values({
        siteId: createdSite.id,
        effectiveDate: s.effectiveDate,
        dailyRate: s.dailyRate,
        ecolaDaily: '0.00',
        isMinimumWage: true,
      });

      siteMap.set(s.siteName, { id: createdSite.id, dailyRate: s.dailyRate });
    }
  }

  for (const emp of data.employees ?? []) {
    const [createdEmp] = await db
      .insert(employees)
      .values({
        organizationId: org.id,
        employeeCode: emp.employeeCode,
        firstName: emp.firstName,
        lastName: emp.lastName,
        sssNo: emp.sssNo,
        philhealthNo: emp.philhealthNo,
        pagibigNo: emp.pagibigNo,
      })
      .returning();

    for (const ded of emp.deductions ?? []) {
      await db.insert(employeeDeductions).values({ employeeId: createdEmp.id, ...ded });
    }

    for (const sh of emp.shifts ?? []) {
      const siteInfo = siteMap.get(sh.siteName);
      if (!siteInfo) continue;

      await db.insert(dtrEntries).values({
        organizationId: org.id,
        employeeId: createdEmp.id,
        siteId: siteInfo.id,
        shiftStart: new Date(sh.shiftStart),
        shiftEnd: new Date(sh.shiftEnd),
        isRestDay: sh.isRestDay ?? false,
        appliedDailyRate: siteInfo.dailyRate,
        appliedEcolaDaily: '0.00',
        status: 'APPROVED',
      });
    }
  }

  revalidatePath('/sites');
  revalidatePath('/employees');
  revalidatePath('/dtr');
  revalidatePath('/payroll');
  revalidatePath('/settings');
}

export async function clearOrgData() {
  assertNotProduction();
  await requireRole(['ADMIN']);
  const org = await getOrCreateDefaultOrg();
  await db.delete(dtrEntries).where(eq(dtrEntries.organizationId, org.id));
  await db.delete(employees).where(eq(employees.organizationId, org.id));
  await db.delete(clientSites).where(eq(clientSites.organizationId, org.id));
  await db.delete(clientCompanies).where(eq(clientCompanies.organizationId, org.id));
  await db.delete(holidayCalendar).where(eq(holidayCalendar.organizationId, org.id));

  revalidatePath('/sites');
  revalidatePath('/employees');
  revalidatePath('/dtr');
  revalidatePath('/payroll');
  revalidatePath('/settings');
}
