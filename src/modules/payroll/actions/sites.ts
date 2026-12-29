'use server';

import { revalidatePath } from 'next/cache';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, clientCompanies, clientSites, siteRateCards, dtrEntries } from '../db';
import { getOrCreateDefaultOrg } from '../db/bootstrap';
import { hasClientBilling } from '../db/features';
import { requireRole } from '../auth/session';

const companySchema = z.object({
  name: z.string().min(2, 'Company name is required'),
  address: z.string().optional(),
  tin: z.string().optional(),
});

const siteSchema = z.object({
  companyId: z.string().uuid().optional(), // not sent by stores
  siteName: z.string().min(2, 'Site name is required'),
  requiredStaffPerShift: z.coerce.number().int().min(1).default(1),
  requiresReliever: z.boolean().default(true),
  dailyRate: z.string().regex(/^\d+(\.\d{1,2})?$/, 'Invalid peso amount'),
  ecolaDaily: z.string().regex(/^\d+(\.\d{1,2})?$/).default('0.00'),
  effectiveDate: z.string().min(10),
  isMinimumWage: z.boolean().default(true),
});

const rateCardSchema = z.object({
  siteId: z.string().uuid(),
  dailyRate: z.string().regex(/^\d+(\.\d{1,2})?$/, 'Invalid peso amount'),
  ecolaDaily: z.string().regex(/^\d+(\.\d{1,2})?$/).default('0.00'),
  effectiveDate: z.string().min(10),
  isMinimumWage: z.boolean().default(true),
});

export async function createClientCompany(formData: FormData) {
  await requireRole(['ADMIN', 'ACCOUNTANT']);
  const org = await getOrCreateDefaultOrg();
  if (!hasClientBilling(org)) {
    throw new Error('Client companies are only for agencies.');
  }
  const parsed = companySchema.parse({
    name: formData.get('name'),
    address: formData.get('address') || '',
    tin: formData.get('tin') || '',
  });

  await db.insert(clientCompanies).values({
    organizationId: org.id,
    name: parsed.name,
    address: parsed.address,
    tin: parsed.tin,
  });

  revalidatePath('/sites');
}

export async function createClientSiteWithRate(formData: FormData) {
  await requireRole(['ADMIN', 'ACCOUNTANT']);
  const org = await getOrCreateDefaultOrg();
  const parsed = siteSchema.parse({
    companyId: formData.get('companyId') || undefined,
    siteName: formData.get('siteName'),
    requiredStaffPerShift: formData.get('requiredStaffPerShift'),
    requiresReliever: formData.get('requiresReliever') === 'on',
    dailyRate: formData.get('dailyRate'),
    ecolaDaily: formData.get('ecolaDaily') || '0.00',
    effectiveDate: formData.get('effectiveDate'),
    isMinimumWage: formData.get('isMinimumWage') === 'on',
  });

  const isAgency = hasClientBilling(org);
  if (isAgency && !parsed.companyId) {
    throw new Error('Select a client company.');
  }

  // Stores have no clients: their branches sit under one internal record for the company itself.
  let [company] = await db
    .select({ id: clientCompanies.id })
    .from(clientCompanies)
    .where(
      and(
        eq(clientCompanies.organizationId, org.id),
        isAgency ? eq(clientCompanies.id, parsed.companyId!) : undefined
      )
    )
    .limit(1);

  if (!company && !isAgency) {
    [company] = await db
      .insert(clientCompanies)
      .values({ organizationId: org.id, name: org.name })
      .returning({ id: clientCompanies.id });
  }

  if (!company) {
    throw new Error('Client company not found in your organization.');
  }

  const [site] = await db
    .insert(clientSites)
    .values({
      organizationId: org.id,
      companyId: company.id,
      siteName: parsed.siteName,
      requiredStaffPerShift: parsed.requiredStaffPerShift,
      requiresReliever: parsed.requiresReliever,
    })
    .returning();

  await db.insert(siteRateCards).values({
    siteId: site.id,
    effectiveDate: parsed.effectiveDate,
    dailyRate: parsed.dailyRate,
    ecolaDaily: parsed.ecolaDaily,
    isMinimumWage: parsed.isMinimumWage,
  });

  revalidatePath('/sites');
}

export async function addSiteRateCard(formData: FormData) {
  await requireRole(['ADMIN', 'ACCOUNTANT']);
  const parsed = rateCardSchema.parse({
    siteId: formData.get('siteId'),
    dailyRate: formData.get('dailyRate'),
    ecolaDaily: formData.get('ecolaDaily') || '0.00',
    effectiveDate: formData.get('effectiveDate'),
    isMinimumWage: formData.get('isMinimumWage') === 'on',
  });

  const org = await getOrCreateDefaultOrg();
  const [site] = await db
    .select({ id: clientSites.id })
    .from(clientSites)
    .where(and(eq(clientSites.id, parsed.siteId), eq(clientSites.organizationId, org.id)))
    .limit(1);

  if (!site) {
    throw new Error('Site not found in your organization.');
  }

  await db.insert(siteRateCards).values(parsed);
  revalidatePath('/sites');
}

// Only empty records can be deleted, so time records and payslips are never lost
export async function deleteClientCompany(formData: FormData) {
  await requireRole(['ADMIN', 'ACCOUNTANT']);
  const org = await getOrCreateDefaultOrg();
  const id = z.string().uuid().parse(formData.get('companyId'));
  const [site] = await db.select({ id: clientSites.id }).from(clientSites)
    .where(and(eq(clientSites.companyId, id), eq(clientSites.organizationId, org.id))).limit(1);
  if (!site) {
    await db.delete(clientCompanies).where(and(eq(clientCompanies.id, id), eq(clientCompanies.organizationId, org.id)));
  }
  revalidatePath('/sites');
}

export async function deleteClientSite(formData: FormData) {
  await requireRole(['ADMIN', 'ACCOUNTANT']);
  const org = await getOrCreateDefaultOrg();
  const id = z.string().uuid().parse(formData.get('siteId'));
  const [used] = await db.select({ id: dtrEntries.id }).from(dtrEntries)
    .where(and(eq(dtrEntries.siteId, id), eq(dtrEntries.organizationId, org.id))).limit(1);
  if (!used) {
    await db.delete(clientSites).where(and(eq(clientSites.id, id), eq(clientSites.organizationId, org.id)));
  }
  revalidatePath('/sites');
}
