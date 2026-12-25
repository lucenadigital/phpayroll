// src/modules/offline/sync-action.ts
'use server';

import crypto from 'node:crypto';
import { z } from 'zod';
import { and, desc, eq, isNull, lte } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { verifyBatch } from '@/modules/devices/signature';
import { deviceRoster } from '@/modules/devices/roster';
import { overtimeStatus } from './shifts';
import { db } from '@/modules/payroll/db';
import {
  clientSites,
  siteRateCards,
  employees,
  dtrEntries,
  leaveEntries,
  organizations,
  devices,
} from '@/modules/payroll/db/schema';
import { getCurrentUser } from '@/modules/payroll/auth/session';

const outboxMutationSchema = z.object({
  id: z.string().uuid(),
  sequence: z.number().int().positive(),
  organizationId: z.string().uuid(),
  entityType: z.enum(['EMPLOYEE', 'SITE', 'DTR_ENTRY', 'LEAVE_ENTRY', 'GUARD_PUNCH']),
  operation: z.enum(['CREATE', 'UPDATE', 'DELETE']),
  recordId: z.string().uuid(),
  payload: z.record(z.string(), z.unknown()),
  prevHash: z.string().min(1),
  payloadHash: z.string().length(64),
  chainHash: z.string().length(64),
  hmacSignature: z.string().min(1),
  createdAt: z.string(),
});

const syncBatchSchema = z.object({
  mutations: z.array(outboxMutationSchema).max(500),
  signature: z.array(z.number().int().min(0).max(255)).max(128).optional(),
});

function serverSha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

function verifyServerHashChain(
  mutations: z.infer<typeof outboxMutationSchema>[]
): { validIds: string[]; quarantinedIds: string[] } {
  const sorted = [...mutations].sort((a, b) => a.sequence - b.sequence);
  const validIds: string[] = [];
  const quarantinedIds: string[] = [];

  for (const item of sorted) {
    const sortedKeys = Object.keys(item.payload).sort();
    const canonicalJson = JSON.stringify(item.payload, sortedKeys);
    const recomputedPayloadHash = serverSha256Hex(canonicalJson);
    const recomputedChainHash = serverSha256Hex(
      `${item.sequence}:${item.prevHash}:${recomputedPayloadHash}`
    );

    if (
      item.payloadHash !== recomputedPayloadHash ||
      item.chainHash !== recomputedChainHash
    ) {
      quarantinedIds.push(item.id);
    } else {
      validIds.push(item.id);
    }
  }

  return { validIds, quarantinedIds };
}

export async function syncOfflineBatchToNeon(rawInput: unknown) {
  const parsed = syncBatchSchema.safeParse(rawInput);
  if (!parsed.success) return { ok: false as const, error: 'Invalid offline sync payload.' };
  const { mutations, signature } = parsed.data;

  // A paired device proves itself with its cookie and signing key; otherwise an admin must be logged in
  const token = (await cookies()).get('phpayroll_device')?.value;
  const [device] = token && signature
    ? await db.select().from(devices).where(and(
        eq(devices.tokenHash, crypto.createHash('sha256').update(token).digest('hex')),
        isNull(devices.revokedAt)))
    : [];
  if (device && !(await verifyBatch(device.publicKey as JsonWebKey, signature!, mutations))) {
    return { ok: false as const, error: 'Device signature check failed. Pair this device again.' };
  }
  const user = device ? null : await getCurrentUser();
  if (!device && (!user || !['ADMIN', 'TIMEKEEPER'].includes(user.role))) {
    return { ok: false as const, error: 'This device is not paired or was switched off.' };
  }
  const orgId = device ? device.organizationId : user!.organizationId;

  const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId)).limit(1);
  if (!org) return { ok: false as const, error: 'Organization not found.' };

  const { validIds, quarantinedIds } = verifyServerHashChain(mutations);
  const syncedIds: string[] = [];

  const ownsEmployee = async (id: string) =>
    (await db.select({ id: employees.id }).from(employees)
      .where(and(eq(employees.id, id), eq(employees.organizationId, orgId))).limit(1)).length > 0;
  const ownsSite = async (id: string) =>
    (await db.select({ id: clientSites.id }).from(clientSites)
      .where(and(eq(clientSites.id, id), eq(clientSites.organizationId, orgId))).limit(1)).length > 0;

  // Rates always come from the site's rate card, never from the device
  const findRate = async (siteId: string, date: string) => {
    const [current] = await db.select().from(siteRateCards)
      .where(and(eq(siteRateCards.siteId, siteId), lte(siteRateCards.effectiveDate, date)))
      .orderBy(desc(siteRateCards.effectiveDate)).limit(1);
    if (current) return current;
    const [earliest] = await db.select().from(siteRateCards)
      .where(eq(siteRateCards.siteId, siteId)).orderBy(siteRateCards.effectiveDate).limit(1);
    return earliest;
  };

  const apply = async (mut: (typeof mutations)[number]): Promise<boolean> => {
    if (mut.organizationId !== orgId) return false;
    const p = mut.payload;
    const isDtr = mut.entityType === 'DTR_ENTRY' || mut.entityType === 'GUARD_PUNCH';
    const ownDraft = and(
      eq(dtrEntries.id, mut.recordId),
      eq(dtrEntries.organizationId, orgId),
      eq(dtrEntries.status, 'DRAFT')
    );

    if (device && mut.operation === 'DELETE') return false;
    if (isDtr && mut.operation === 'DELETE') {
      await db.delete(dtrEntries).where(ownDraft);
      return true;
    }

    const employeeId = z.string().uuid().safeParse(p.employeeId);
    if (!employeeId.success || !(await ownsEmployee(employeeId.data))) return false;

    if (mut.entityType === 'LEAVE_ENTRY' && mut.operation !== 'DELETE') {
      await db.insert(leaveEntries).values({
        id: mut.recordId,
        organizationId: orgId,
        employeeId: employeeId.data,
        leaveType: String(p.leaveType ?? 'SIL'),
        paid: Boolean(p.paid ?? true),
        startDate: String(p.startDate),
        endDate: String(p.endDate),
      }).onConflictDoNothing();
      return true;
    }
    if (!isDtr) return false;

    const siteId = z.string().uuid().safeParse(p.siteId);
    if (!siteId.success || !(await ownsSite(siteId.data))) return false;
    if (device && siteId.data !== device.siteId) return false;

    const shiftStart = new Date(String(p.shiftStart));
    const shiftEnd = new Date(String(p.shiftEnd));
    const breakMinutes = Number(p.breakMinutes ?? 0);
    const workedMinutes = (shiftEnd.getTime() - shiftStart.getTime()) / 60000 - breakMinutes;
    // Equal start and end means the shift is still open
    if (!Number.isInteger(breakMinutes) || breakMinutes < 0 || !(workedMinutes <= 24 * 60) || shiftEnd < shiftStart) {
      return false;
    }

    const manilaDate = new Date(shiftStart.getTime() + 8 * 3600000).toISOString().slice(0, 10);
    const rate = await findRate(siteId.data, manilaDate);
    if (!rate) return false;

    const otStatus = overtimeStatus(workedMinutes, org.businessType, Number(org.regularHoursPerDay));

    await db.insert(dtrEntries).values({
      id: mut.recordId,
      organizationId: orgId,
      employeeId: employeeId.data,
      siteId: siteId.data,
      shiftStart,
      shiftEnd,
      isRestDay: Boolean(p.isRestDay ?? false),
      breakMinutes,
      otStatus,
      appliedDailyRate: rate.dailyRate,
      appliedEcolaDaily: rate.ecolaDaily,
      status: 'DRAFT',
    }).onConflictDoUpdate({
      target: dtrEntries.id,
      set: { shiftStart, shiftEnd, breakMinutes, otStatus },
      // Never touch another organization's entry or one an admin already approved
      setWhere: and(eq(dtrEntries.organizationId, orgId), eq(dtrEntries.status, 'DRAFT')),
    });
    return true;
  };

  const clean = mutations.filter((m) => validIds.includes(m.id)).sort((a, b) => a.sequence - b.sequence);
  for (const mut of clean) {
    if (await apply(mut)) syncedIds.push(mut.id);
    else quarantinedIds.push(mut.id);
  }

  if (syncedIds.length > 0) {
    revalidatePath('/dtr');
    revalidatePath('/payroll');
  }
  const roster = device
    ? { employees: await deviceRoster(orgId), gracePeriodMins: org.gracePeriodMins }
    : null;
  return { ok: true as const, syncedIds, quarantinedIds, roster };
}
