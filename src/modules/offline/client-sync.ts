// src/modules/offline/client-sync.ts
'use client';

import { offlineDb } from './db';
import { prepareOutboxSyncBatch } from './sandbox';
import { syncOfflineBatchToNeon } from './sync-action';

export async function flushLocalToNeon(authenticatedOrgId: string) {
  const meta = await offlineDb.workspaceMeta.get('active_workspace');
  const isSandboxPromotion = meta?.mode === 'SANDBOX';

  const { cleanMutations, quarantinedIds } = await prepareOutboxSyncBatch();

  // Nothing to sync if already authenticated and outbox is empty
  if (!isSandboxPromotion && cleanMutations.length === 0) {
    return { syncedCount: 0, quarantinedCount: quarantinedIds.length };
  }

  const [sandboxCompanies, sandboxSites, sandboxEmployees] = isSandboxPromotion
    ? await Promise.all([
        offlineDb.companies.toArray(),
        offlineDb.sites.toArray(),
        offlineDb.employees.toArray(),
      ])
    : [[], [], []];

  const result = await syncOfflineBatchToNeon({
    isSandboxPromotion,
    sandboxCompanies,
    sandboxSites,
    sandboxEmployees,
    mutations: cleanMutations,
  });

  if (!result.ok) {
    throw new Error(result.error);
  }

  // Mark synced & server-quarantined items in IndexedDB
  await offlineDb.transaction('rw', [offlineDb.outbox, offlineDb.workspaceMeta], async () => {
    if (result.syncedIds.length > 0) {
      await offlineDb.outbox
        .where('id')
        .anyOf(result.syncedIds)
        .modify({ status: 'SYNCED' });
    }

    if (result.quarantinedIds.length > 0) {
      await offlineDb.outbox
        .where('id')
        .anyOf(result.quarantinedIds)
        .modify({ status: 'QUARANTINED' });
    }

    await offlineDb.workspaceMeta.put({
      id: 'active_workspace',
      mode: 'AUTHENTICATED',
      organizationId: authenticatedOrgId,
      organizationName: meta?.organizationName ?? 'Workspace',
      planTier: meta?.planTier ?? 'FREE',
      lastSyncedAt: new Date().toISOString(),
    });
  });

  return {
    syncedCount: result.syncedIds.length,
    quarantinedCount: quarantinedIds.length + result.quarantinedIds.length,
  };
}
