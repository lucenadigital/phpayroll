// src/modules/offline/sandbox.ts
'use client';

import { offlineDb, type OutboxMutation } from './db';
import { signChainRecord, verifyLocalChain } from './crypto';

const SANDBOX_ORG_ID = '00000000-0000-4000-8000-000000000001';

/**
 * Appends a tamper-signed mutation into the local IndexedDB outbox.
 */
export async function appendSignedMutation(params: {
  organizationId: string;
  entityType: OutboxMutation['entityType'];
  operation: OutboxMutation['operation'];
  recordId: string;
  payload: Record<string, unknown>;
}): Promise<OutboxMutation> {
  const lastEntry = await offlineDb.outbox.orderBy('sequence').last();
  const nextSeq = (lastEntry?.sequence ?? 0) + 1;
  const prevHash = lastEntry?.chainHash ?? 'GENESIS';

  const signed = await signChainRecord(nextSeq, prevHash, params.payload);

  const mutation: OutboxMutation = {
    id: crypto.randomUUID(),
    sequence: signed.sequence,
    organizationId: params.organizationId,
    entityType: params.entityType,
    operation: params.operation,
    recordId: params.recordId,
    payload: params.payload,
    prevHash: signed.prevHash,
    payloadHash: signed.payloadHash,
    chainHash: signed.chainHash,
    hmacSignature: signed.hmacSignature,
    status: 'PENDING',
    createdAt: new Date().toISOString(),
  };

  await offlineDb.outbox.add(mutation);
  return mutation;
}

/**
 * Initializes zero-signup Guest Sandbox Mode in IndexedDB.
 */
export async function initGuestSandbox(
  businessType: 'AGENCY' | 'BUSINESS' = 'AGENCY'
): Promise<void> {
  const existing = await offlineDb.workspaceMeta.get('active_workspace');
  // Never wipe a device that belongs to a real account
  if (existing?.mode === 'AUTHENTICATED') return;
  if (
    existing &&
    existing.mode === 'SANDBOX' &&
    existing.businessType === businessType
  ) {
    return;
  }

  const isAgency = businessType === 'AGENCY';

  await offlineDb.transaction(
    'rw',
    [
      offlineDb.workspaceMeta,
      offlineDb.companies,
      offlineDb.sites,
      offlineDb.employees,
      offlineDb.dtrEntries,
      offlineDb.outbox,
    ],
    async () => {
      await offlineDb.companies.clear();
      await offlineDb.sites.clear();
      await offlineDb.employees.clear();
      await offlineDb.dtrEntries.clear();
      await offlineDb.outbox.clear();

      await offlineDb.workspaceMeta.put({
        id: 'active_workspace',
        mode: 'SANDBOX',
        businessType,
        organizationId: SANDBOX_ORG_ID,
        organizationName: isAgency
          ? 'Metro Shield Security Agency (Guest Sandbox)'
          : 'Quezon Retail Store & Cafe (Guest Sandbox)',
        planTier: 'PRO',
        lastSyncedAt: null,
      });

      const companyId = crypto.randomUUID();
      const siteAId = crypto.randomUUID();
      const siteBId = crypto.randomUUID();
      const emp1Id = crypto.randomUUID();
      const emp2Id = crypto.randomUUID();

      await offlineDb.companies.add({
        id: companyId,
        organizationId: SANDBOX_ORG_ID,
        name: isAgency ? 'Metro Retail Holdings Inc.' : 'Main Store Operations',
        address: 'Lucena City, Quezon',
        tin: '123-456-789-000',
        isActive: true,
      });

      await offlineDb.sites.bulkAdd([
        {
          id: siteAId,
          organizationId: SANDBOX_ORG_ID,
          companyId,
          siteName: isAgency ? 'Store A - Downtown Post' : 'Main Branch - Downtown',
          requiredStaffPerShift: 2,
          requiresReliever: isAgency,
          isActive: true,
          dailyRate: '645.00',
          ecolaDaily: '0.00',
          isMinimumWage: true,
        },
        {
          id: siteBId,
          organizationId: SANDBOX_ORG_ID,
          companyId,
          siteName: isAgency ? 'Store B - Highway Depot' : 'Branch 2 - Diversion Rd',
          requiredStaffPerShift: 1,
          requiresReliever: false,
          isActive: true,
          dailyRate: '695.00',
          ecolaDaily: '15.00',
          isMinimumWage: false,
        },
      ]);

      // Inside initGuestSandbox() in src/modules/offline/sandbox.ts
      await offlineDb.employees.bulkAdd([
        {
          id: emp1Id,
          organizationId: SANDBOX_ORG_ID,
          employeeCode: isAgency ? 'SG-001' : 'EMP-001',
          firstName: 'Juan',
          lastName: 'Dela Cruz',
          pin: '1234',
          faceDescriptor: null,
          isActive: true,
          employmentStatus: 'ACTIVE',
          restDays: '0',
        },
        {
          id: emp2Id,
          organizationId: SANDBOX_ORG_ID,
          employeeCode: isAgency ? 'SG-002' : 'EMP-002',
          firstName: 'Maria',
          lastName: 'Santos',
          pin: '5678',
          faceDescriptor: null,
          isActive: true,
          employmentStatus: 'ACTIVE',
          restDays: '6',
        },
      ]);

    }
  );
}


/**
 * Packages and verifies all pending IndexedDB mutations for Neon sync
 * when a Sandbox user signs up or an offline device reconnects.
 */
export async function prepareOutboxSyncBatch() {
  // Verify from GENESIS: synced blocks are the anchor for pending ones
  const all = await offlineDb.outbox.orderBy('sequence').toArray();
  const pending = all.filter((m) => m.status === 'PENDING');
  const broken = new Set((await verifyLocalChain(all)).brokenIds);
  const brokenIds = pending.filter((m) => broken.has(m.id)).map((m) => m.id);

  if (brokenIds.length > 0) {
    await offlineDb.outbox.where('id').anyOf(brokenIds).modify({ status: 'QUARANTINED' });
  }

  const cleanMutations = pending.filter(
    (m) => !broken.has(m.id)
  );

  return {
    cleanMutations,
    quarantinedIds: brokenIds,
  };
}
