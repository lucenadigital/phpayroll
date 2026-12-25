'use client';

import { offlineDb, type OutboxMutation } from './db';
import { prepareOutboxSyncBatch } from './sandbox';
import { syncOfflineBatchToNeon } from './sync-action';
import { signBatch } from '@/modules/devices/signature';

export async function flushLocalToNeon(authenticatedOrgId: string) {
  const meta = await offlineDb.workspaceMeta.get('active_workspace');
  if (meta?.mode !== 'AUTHENTICATED' || meta.organizationId !== authenticatedOrgId) {
    throw new Error('Demo data is sample only and is not copied to a real account.');
  }

  const { cleanMutations, quarantinedIds } = await prepareOutboxSyncBatch();

  // Keep each request under the Server Action size limit (selfies are large)
  const batch: OutboxMutation[] = [];
  let size = 0;
  for (const m of cleanMutations) {
    size += JSON.stringify(m).length;
    if (batch.length > 0 && size > 700_000) break;
    batch.push(m);
  }

  const signature = meta.signingKey ? await signBatch(meta.signingKey, batch) : undefined;
  const result = await syncOfflineBatchToNeon({ mutations: batch, signature });
  if (!result.ok) throw new Error(result.error);

  await offlineDb.transaction('rw', [offlineDb.outbox, offlineDb.workspaceMeta, offlineDb.employees], async () => {
    await offlineDb.outbox.where('id').anyOf(result.syncedIds).modify({ status: 'SYNCED' });
    await offlineDb.outbox.where('id').anyOf(result.quarantinedIds).modify({ status: 'QUARANTINED' });
    // Paired devices also receive new PINs, staff and settings
    if (result.roster) {
      await offlineDb.employees.clear();
      await offlineDb.employees.bulkAdd(result.roster.employees);
    }
    await offlineDb.workspaceMeta.update('active_workspace', {
      lastSyncedAt: new Date().toISOString(),
      ...(result.roster ? { gracePeriodMins: result.roster.gracePeriodMins } : {}),
    });
  });

  return {
    syncedCount: result.syncedIds.length,
    quarantinedCount: quarantinedIds.length + result.quarantinedIds.length,
  };
}
