'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db, clientCompanies, clientSites, siteRateCards } from '../db';
import { getOrCreateDefaultOrg } from '../db/bootstrap';

const companySchema = z.object({
  name: z.string().min(2, 'Company name is required'),
  address: z.string().optional(),
  tin: z.string().optional(),
});

const siteSchema = z.object({
  companyId: z.string().uuid(),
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
  const org = await getOrCreateDefaultOrg();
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
  const org = await getOrCreateDefaultOrg();
  const parsed = siteSchema.parse({
    companyId: formData.get('companyId'),
    siteName: formData.get('siteName'),
    requiredStaffPerShift: formData.get('requiredStaffPerShift'),
    requiresReliever: formData.get('requiresReliever') === 'on',
    dailyRate: formData.get('dailyRate'),
    ecolaDaily: formData.get('ecolaDaily') || '0.00',
    effectiveDate: formData.get('effectiveDate'),
    isMinimumWage: formData.get('isMinimumWage') === 'on',
  });

  const [site] = await db
    .insert(clientSites)
    .values({
      organizationId: org.id,
      companyId: parsed.companyId,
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
  const parsed = rateCardSchema.parse({
    siteId: formData.get('siteId'),
    dailyRate: formData.get('dailyRate'),
    ecolaDaily: formData.get('ecolaDaily') || '0.00',
    effectiveDate: formData.get('effectiveDate'),
    isMinimumWage: formData.get('isMinimumWage') === 'on',
  });

  await db.insert(siteRateCards).values(parsed);
  revalidatePath('/sites');
}
