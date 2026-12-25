// src/modules/offline/sync-action.ts
'use server';

import crypto from 'node:crypto';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { db } from '@/modules/payroll/db';
import {
  clientCompanies,
  clientSites,
  siteRateCards,
  employees,
  dtrEntries,
  leaveEntries,
} from '@/modules/payroll/db/schema';
import { getCurrentUser } from '@/modules/payroll/auth/session';

const SANDBOX_ORG_ID = '00000000-0000-4000-8000-000000000001';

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
  isSandboxPromotion: z.boolean().default(false),
  sandboxCompanies: z
    .array(
      z.object({
        id: z.string().uuid(),
        name: z.string().min(1),
        address: z.string().nullable().optional(),
        tin: z.string().nullable().optional(),
      })
    )
    .default([]),
  sandboxSites: z
    .array(
      z.object({
        id: z.string().uuid(),
        companyId: z.string().uuid(),
        siteName: z.string().min(1),
        requiredStaffPerShift: z.number().int().default(1),
        requiresReliever: z.boolean().default(true),
        dailyRate: z.string(),
        ecolaDaily: z.string().default('0.00'),
        isMinimumWage: z.boolean().default(true),
      })
    )
    .default([]),
  sandboxEmployees: z
    .array(
      z.object({
        id: z.string().uuid(),
        employeeCode: z.string().min(1),
        firstName: z.string().min(1),
        lastName: z.string().min(1),
        restDays: z.string().default('0'),
      })
    )
    .default([]),
  mutations: z.array(outboxMutationSchema),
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

  let expectedPrevHash = sorted[0]?.prevHash ?? 'GENESIS';

  for (const item of sorted) {
    const sortedKeys = Object.keys(item.payload).sort();
    const canonicalJson = JSON.stringify(item.payload, sortedKeys);
    const recomputedPayloadHash = serverSha256Hex(canonicalJson);
    const recomputedChainHash = serverSha256Hex(
      `${item.sequence}:${expectedPrevHash}:${recomputedPayloadHash}`
    );

    if (
      item.prevHash !== expectedPrevHash ||
      item.payloadHash !== recomputedPayloadHash ||
      item.chainHash !== recomputedChainHash
    ) {
      quarantinedIds.push(item.id);
    } else {
      validIds.push(item.id);
    }

    expectedPrevHash = item.chainHash;
  }

  return { validIds, quarantinedIds };
}

export async function syncOfflineBatchToNeon(rawInput: unknown) {
  const user = await getCurrentUser();
  if (!user?.organizationId) {
    return {
      ok: false as const,
      error: 'Authentication required to sync offline records to Neon.',
    };
  }
  const targetOrgId = user.organizationId;

  const parsed = syncBatchSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: 'Invalid offline sync payload.',
      issues: parsed.error.flatten(),
    };
  }

  const {
    isSandboxPromotion,
    sandboxCompanies,
    sandboxSites,
    sandboxEmployees,
    mutations,
  } = parsed.data;

  const { validIds, quarantinedIds } = verifyServerHashChain(mutations);
  const cleanMutations = mutations.filter((m) => validIds.includes(m.id));

  // 1. If promoting a Guest Sandbox, seed its base companies, sites, rate cards, and employees first
  if (isSandboxPromotion) {
    for (const comp of sandboxCompanies) {
      await db
        .insert(clientCompanies)
        .values({
          id: comp.id,
          organizationId: targetOrgId,
          name: comp.name,
          address: comp.address ?? null,
          tin: comp.tin ?? null,
          isActive: true,
        })
        .onConflictDoNothing();
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    for (const site of sandboxSites) {
      await db
        .insert(clientSites)
        .values({
          id: site.id,
          organizationId: targetOrgId,
          companyId: site.companyId,
          siteName: site.siteName,
          requiredStaffPerShift: site.requiredStaffPerShift,
          requiresReliever: site.requiresReliever,
          isActive: true,
        })
        .onConflictDoNothing();

      await db
        .insert(siteRateCards)
        .values({
          siteId: site.id,
          effectiveDate: todayStr,
          dailyRate: site.dailyRate,
          ecolaDaily: site.ecolaDaily,
          isMinimumWage: site.isMinimumWage,
        })
        .onConflictDoNothing();
    }

    for (const emp of sandboxEmployees) {
      await db
        .insert(employees)
        .values({
          id: emp.id,
          organizationId: targetOrgId,
          employeeCode: emp.employeeCode,
          firstName: emp.firstName,
          lastName: emp.lastName,
          restDays: emp.restDays,
          isActive: true,
          employmentStatus: 'ACTIVE',
        })
        .onConflictDoNothing();
    }
  }

  // 2. Replay verified mutations in strict sequence order
  for (const mut of cleanMutations) {
    if (
      mut.organizationId !== SANDBOX_ORG_ID &&
      mut.organizationId !== targetOrgId
    ) {
      continue;
    }

    const p = mut.payload;

    if (mut.entityType === 'DTR_ENTRY' || mut.entityType === 'GUARD_PUNCH') {
      if (mut.operation === 'DELETE') {
        await db.delete(dtrEntries).where(eq(dtrEntries.id, mut.recordId));
      } else {
        await db
          .insert(dtrEntries)
          .values({
            id: mut.recordId,
            organizationId: targetOrgId,
            employeeId: String(p.employeeId),
            siteId: String(p.siteId),
            shiftStart: new Date(String(p.shiftStart)),
            shiftEnd: new Date(String(p.shiftEnd)),
            isRestDay: Boolean(p.isRestDay ?? false),
            breakMinutes: Number(p.breakMinutes ?? 0),
            otStatus:
              (p.otStatus as 'APPROVED' | 'PENDING' | 'REJECTED') ?? 'PENDING',
            appliedDailyRate: String(p.appliedDailyRate ?? '0.00'),
            appliedEcolaDaily: String(p.appliedEcolaDaily ?? '0.00'),
            status: (p.status as 'DRAFT' | 'APPROVED') ?? 'DRAFT',
          })
          .onConflictDoUpdate({
            target: dtrEntries.id,
            set: {
              shiftEnd: new Date(String(p.shiftEnd)),
              breakMinutes: Number(p.breakMinutes ?? 0),
              status: (p.status as 'DRAFT' | 'APPROVED') ?? 'DRAFT',
            },
          });
      }
    }

    if (mut.entityType === 'LEAVE_ENTRY' && mut.operation !== 'DELETE') {
      await db
        .insert(leaveEntries)
        .values({
          id: mut.recordId,
          organizationId: targetOrgId,
          employeeId: String(p.employeeId),
          leaveType: String(p.leaveType ?? 'SIL'),
          paid: Boolean(p.paid ?? true),
          startDate: String(p.startDate),
          endDate: String(p.endDate),
        })
        .onConflictDoNothing();
    }
  }

  return {
    ok: true as const,
    syncedIds: validIds,
    quarantinedIds,
  };
}
