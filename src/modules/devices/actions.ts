'use server';

import crypto from 'node:crypto';
import { and, desc, eq, gt, isNull, lte } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { db, devices, employees, clientSites, clientCompanies, organizations, siteRateCards } from '@/modules/payroll/db';
import { requireRole } from '@/modules/payroll/auth/session';
import { hashPin } from './pin';
import { deviceRoster } from './roster';

const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

export async function setEmployeePin(formData: FormData) {
  const user = await requireRole(['ADMIN']);
  const pin = String(formData.get('pin') ?? '');
  if (!/^\d{4}$/.test(pin)) return;
  await db.update(employees).set({ pinHash: await hashPin(pin) })
    .where(and(eq(employees.id, String(formData.get('employeeId'))), eq(employees.organizationId, user.organizationId)));
  revalidatePath('/devices');
}

export async function createPairingCode(_prev: string, formData: FormData): Promise<string> {
  const user = await requireRole(['ADMIN']);
  const [site] = await db.select().from(clientSites)
    .where(and(eq(clientSites.id, String(formData.get('siteId'))), eq(clientSites.organizationId, user.organizationId)));
  if (!site) return '';
  const code = crypto.randomBytes(5).toString('hex').toUpperCase();
  await db.insert(devices).values({
    organizationId: user.organizationId,
    siteId: site.id,
    name: String(formData.get('name') || 'Device').slice(0, 100),
    codeHash: sha(code),
    codeExpiresAt: new Date(Date.now() + 10 * 60_000),
  });
  revalidatePath('/devices');
  return code;
}

export async function revokeDevice(formData: FormData) {
  const user = await requireRole(['ADMIN']);
  await db.update(devices).set({ revokedAt: new Date() })
    .where(and(eq(devices.id, String(formData.get('deviceId'))), eq(devices.organizationId, user.organizationId)));
  revalidatePath('/devices');
}

/** Called by the new phone or tablet. The code works once and expires after 10 minutes. */
export async function claimDevice(code: string, publicKey: JsonWebKey) {
  const token = crypto.randomBytes(32).toString('hex');
  const [device] = await db.update(devices).set({ tokenHash: sha(token), publicKey })
    .where(and(
      eq(devices.codeHash, sha(code.trim().toUpperCase())),
      gt(devices.codeExpiresAt, new Date()),
      isNull(devices.tokenHash),
      isNull(devices.revokedAt)
    )).returning();
  if (!device) return { ok: false as const, error: 'That code is wrong, expired or already used.' };

  const orgId = device.organizationId;
  const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId));
  const [site] = await db.select().from(clientSites).where(eq(clientSites.id, device.siteId));
  const [company] = await db.select().from(clientCompanies).where(eq(clientCompanies.id, site.companyId));
  const today = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
  const [rate] = await db.select().from(siteRateCards)
    .where(and(eq(siteRateCards.siteId, site.id), lte(siteRateCards.effectiveDate, today)))
    .orderBy(desc(siteRateCards.effectiveDate)).limit(1);
  (await cookies()).set('phpayroll_device', token, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 365 * 86400,
  });

  // Send only what the device needs: no government ID numbers
  return {
    ok: true as const,
    org: { id: org.id, name: org.name, businessType: org.businessType, planTier: org.planTier, gracePeriodMins: org.gracePeriodMins },
    company: { id: company.id, organizationId: orgId, name: company.name, isActive: true },
    site: {
      id: site.id, organizationId: orgId, companyId: site.companyId, siteName: site.siteName,
      requiredStaffPerShift: site.requiredStaffPerShift, requiresReliever: site.requiresReliever, isActive: true,
      dailyRate: rate?.dailyRate ?? '0.00', ecolaDaily: rate?.ecolaDaily ?? '0.00', isMinimumWage: rate?.isMinimumWage ?? true,
    },
    employees: await deviceRoster(orgId),
  };
}
