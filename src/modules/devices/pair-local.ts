'use client';

import { offlineDb } from '@/modules/offline/db';
import { claimDevice } from './actions';
import { createSigningKeys } from './signature';

export async function pairThisDevice(code: string): Promise<{ error: string } | { path: '/guard' | '/kiosk' }> {
  const meta = await offlineDb.workspaceMeta.get('active_workspace');
  if (meta?.mode === 'AUTHENTICATED' && (await offlineDb.outbox.where('status').equals('PENDING').count())) {
    return { error: 'This device has unsynced punches. Sync them before pairing again.' };
  }
  const keys = await createSigningKeys();
  const data = await claimDevice(code, keys.publicKey);
  if (!data.ok) return { error: data.error };

  const t = offlineDb;
  await t.transaction('rw', [t.workspaceMeta, t.companies, t.sites, t.employees, t.dtrEntries, t.leaveEntries, t.outbox], async () => {
    await Promise.all([t.companies, t.sites, t.employees, t.dtrEntries, t.leaveEntries, t.outbox].map((x) => x.clear()));
    await t.companies.add(data.company);
    await t.sites.add(data.site);
    await t.employees.bulkAdd(data.employees);
    await t.workspaceMeta.put({
      id: 'active_workspace',
      mode: 'AUTHENTICATED',
      businessType: data.org.businessType,
      organizationId: data.org.id,
      organizationName: data.org.name,
      planTier: data.org.planTier,
      gracePeriodMins: data.org.gracePeriodMins,
      lockedSiteId: data.site.id,
      signingKey: keys.privateKey,
      lastSyncedAt: null,
    });
  });
  return { path: data.org.businessType === 'AGENCY' ? '/guard' : '/kiosk' };
}
