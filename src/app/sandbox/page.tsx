// src/app/sandbox/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  offlineDb,
  type LocalEmployee,
  type LocalClientSite,
  type LocalDtrEntry,
  type LocalWorkspaceMeta,
  type OutboxMutation,
} from '@/modules/offline/db';
import { initGuestSandbox, appendSignedMutation } from '@/modules/offline/sandbox';
import { verifyLocalChain } from '@/modules/offline/crypto';
import { flushLocalToNeon } from '@/modules/offline/client-sync';

export default function SandboxTestPage() {
  const router = useRouter();
  const [meta, setMeta] = useState<LocalWorkspaceMeta | null>(null);
  const [employees, setEmployees] = useState<LocalEmployee[]>([]);
  const [sites, setSites] = useState<LocalClientSite[]>([]);
  const [dtrs, setDtrs] = useState<LocalDtrEntry[]>([]);
  const [outboxList, setOutboxList] = useState<OutboxMutation[]>([]);
  const [chainValid, setChainValid] = useState<boolean>(true);
  const [brokenIds, setBrokenIds] = useState<string[]>([]);
  const [syncMsg, setSyncMsg] = useState<string>('');
  const [isOnline, setIsOnline] = useState<boolean>(true);

  async function reloadLocalState() {
    let currentMeta = await offlineDb.workspaceMeta.get('active_workspace');
    if (!currentMeta) {
      await initGuestSandbox('AGENCY');
      currentMeta = await offlineDb.workspaceMeta.get('active_workspace');
    }

    const [emps, sts, entries, outbox] = await Promise.all([
      offlineDb.employees.toArray(),
      offlineDb.sites.toArray(),
      offlineDb.dtrEntries.toArray(),
      offlineDb.outbox.orderBy('sequence').toArray(),
    ]);

    setMeta(currentMeta ?? null);
    setEmployees(emps);
    setSites(sts);
    setDtrs(entries);
    setOutboxList(outbox);

    const check = await verifyLocalChain(outbox);
    setChainValid(check.valid);
    setBrokenIds(check.brokenIds);
  }

  useEffect(() => {
    setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    reloadLocalState();

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const isAgency = meta?.businessType !== 'BUSINESS';
  const shiftHours = isAgency ? 12 : 8;

  async function handleAddOfflineShift() {
    if (meta?.mode === 'AUTHENTICATED') return setSyncMsg('Test tools are off on a paired device.');
    const emp = employees[0];
    const site = sites[0];
    if (!meta || !emp || !site) return;

    const id = crypto.randomUUID();
    const now = new Date();
    const end = new Date(now.getTime() + shiftHours * 60 * 60 * 1000);

    const entry: LocalDtrEntry = {
      id,
      organizationId: meta.organizationId,
      employeeId: emp.id,
      siteId: site.id,
      shiftStart: now.toISOString(),
      shiftEnd: end.toISOString(),
      isRestDay: false,
      breakMinutes: 60,
      otStatus: 'APPROVED',
      appliedDailyRate: site.dailyRate,
      appliedEcolaDaily: site.ecolaDaily,
      status: 'DRAFT',
      source: 'SANDBOX',
    };

    await offlineDb.dtrEntries.add(entry);
    await appendSignedMutation({
      organizationId: meta.organizationId,
      entityType: 'DTR_ENTRY',
      operation: 'CREATE',
      recordId: id,
      payload: entry as unknown as Record<string, unknown>,
    });

    setSyncMsg('');
    await reloadLocalState();
  }

  async function handleSimulateTamper() {
    if (meta?.mode === 'AUTHENTICATED') return setSyncMsg('Test tools are off on a paired device.');
    const target = [...outboxList].reverse().find((m) => m.status === 'PENDING');
    if (!target) {
      setSyncMsg('Log at least one offline shift first before simulating tamper.');
      return;
    }

    // Directly alter payload in IndexedDB without updating payloadHash/chainHash/HMAC
    await offlineDb.outbox.update(target.id, {
      payload: {
        ...target.payload,
        appliedDailyRate: '9999.00',
      },
    });

    setSyncMsg(
      `Tampered block #${target.sequence} (inflated rate to ₱9999.00) without re-signing.`
    );
    await reloadLocalState();
  }

  async function handleResetSandbox() {
    if (meta?.mode === 'AUTHENTICATED') return;
    const currentType = meta?.businessType ?? 'AGENCY';
    await offlineDb.workspaceMeta.delete('active_workspace');
    await initGuestSandbox(currentType);
    setSyncMsg('Sandbox reset to clean GENESIS state.');
    await reloadLocalState();
  }

  async function handleTestSyncToNeon() {
    setSyncMsg('Verifying chain & syncing to Neon...');
    try {
      const res = await flushLocalToNeon(meta?.organizationId ?? '');
      setSyncMsg(
        `Sync complete: ${res.syncedCount} clean block(s) synced, ${res.quarantinedCount} tampered block(s) quarantined.`
      );
      await reloadLocalState();
    } catch (err) {
      setSyncMsg(err instanceof Error ? err.message : 'Log in first to sync to Neon.');
    }
  }

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-6">
      <div
        className={`rounded-xl border p-4 ${
          chainValid
            ? 'border-amber-300 bg-amber-50'
            : 'border-red-300 bg-red-50'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-lg font-bold text-slate-900">
            {meta?.organizationName ?? 'Guest Sandbox (Offline IndexedDB)'}
          </h1>
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                isOnline
                  ? 'bg-emerald-100 text-emerald-900'
                  : 'bg-slate-800 text-white'
              }`}
            >
              {isOnline ? 'ONLINE' : 'OFFLINE (AIRPLANE MODE)'}
            </span>
            <span className="rounded-full bg-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-950">
              {isAgency ? 'AGENCY MODE' : 'STORE / COMPANY MODE'}
            </span>
          </div>
        </div>
        <p className="mt-1 text-sm text-slate-700">
          Hash Chain Status:{' '}
          <strong className={chainValid ? 'text-emerald-800' : 'text-red-700'}>
            {chainValid
              ? `VALID (${outboxList.length} signed blocks)`
              : `TAMPER DETECTED (${brokenIds.length} broken link(s))`}
          </strong>
        </p>
      </div>

      <div className="flex flex-wrap gap-2.5">
        <button
          onClick={handleAddOfflineShift}
          className="rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          + Log Signed {shiftHours}-Hr Shift
        </button>
        <button
          onClick={handleSimulateTamper}
          className="rounded-lg border border-red-300 bg-red-50 px-3.5 py-2 text-sm font-medium text-red-800 hover:bg-red-100"
        >
          Simulate DB Tamper
        </button>
        <button
          onClick={handleTestSyncToNeon}
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
        >
          Sync to Neon
        </button>
        <button
          onClick={handleResetSandbox}
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
        >
          Reset Chain
        </button>
        <button
          onClick={() => router.push('/demo')}
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
        >
          Switch Mode (/demo)
        </button>
        <button
          onClick={() => router.push('/login')}
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
        >
          Login
        </button>
      </div>

      {syncMsg && (
        <p className="rounded-lg border border-slate-200 bg-slate-100 p-3 text-sm text-slate-800">
          {syncMsg}
        </p>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="mb-2 text-sm font-semibold text-slate-700">
          Signed Outbox Ledger ({outboxList.length})
        </h2>
        {outboxList.length === 0 ? (
          <p className="text-xs text-slate-500">No outbox mutations recorded yet.</p>
        ) : (
          <ul className="space-y-1.5 text-xs text-slate-600">
            {outboxList.map((m) => {
              const isBroken = brokenIds.includes(m.id);
              return (
                <li
                  key={m.id}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded p-2 font-mono ${
                    isBroken || m.status === 'QUARANTINED'
                      ? 'border border-red-200 bg-red-50 text-red-900'
                      : 'bg-slate-50'
                  }`}
                >
                  <span>
                    #{m.sequence} | {m.entityType} | hash:{m.chainHash.slice(0, 10)}…
                  </span>
                  <span className="font-semibold">
                    {isBroken ? 'BROKEN' : m.status}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="mb-2 text-sm font-semibold text-slate-700">
          Local IndexedDB DTR Entries ({dtrs.length})
        </h2>
        <ul className="space-y-1 text-xs text-slate-600">
          {dtrs.map((d) => (
            <li key={d.id} className="rounded bg-slate-50 p-2 font-mono">
              {d.id.slice(0, 8)}... | {shiftHours}h | Rate: ₱{d.appliedDailyRate} | {d.shiftStart}
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
