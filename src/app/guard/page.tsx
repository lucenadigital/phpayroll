// src/app/guard/page.tsx
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Shield, Wifi, WifiOff } from 'lucide-react';
import {
  offlineDb,
  type LocalClientSite,
  type LocalDtrEntry,
  type LocalEmployee,
  type LocalWorkspaceMeta,
} from '@/modules/offline/db';
import { initGuestSandbox } from '@/modules/offline/sandbox';
import {
  captureOfflineGps,
  recordGuardDutyPunch,
  type GpsReading,
} from '@/modules/offline/guard-punch';
import { GuardAuthCard } from './components/GuardAuthCard';
import { ShiftDutyPanel } from './components/ShiftDutyPanel';

export default function GuardPortalPage() {
  const [meta, setMeta] = useState<LocalWorkspaceMeta | null>(null);
  const [employees, setEmployees] = useState<LocalEmployee[]>([]);
  const [sites, setSites] = useState<LocalClientSite[]>([]);
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [selectedSiteId, setSelectedSiteId] = useState('');
  const [scheduledStartHour, setScheduledStartHour] = useState(6);
  const [unlocked, setUnlocked] = useState(false);
  const [activeShifts, setActiveShifts] = useState<Record<string, LocalDtrEntry>>({});
  const [gps, setGps] = useState<GpsReading>({
    lat: null,
    lng: null,
    accuracy: null,
    status: 'UNAVAILABLE',
  });
  const [isOnline, setIsOnline] = useState(true);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);

  async function refreshGps() {
    const reading = await captureOfflineGps(4000);
    setGps(reading);
  }

  async function loadGuardState() {
    let currentMeta = await offlineDb.workspaceMeta.get('active_workspace');
    if (!currentMeta) {
      await initGuestSandbox('AGENCY');
      currentMeta = await offlineDb.workspaceMeta.get('active_workspace');
    }

    const [emps, sts, allDtrs] = await Promise.all([
      offlineDb.employees.filter((e) => e.isActive).toArray(),
      offlineDb.sites.filter((s) => s.isActive).toArray(),
      offlineDb.dtrEntries.toArray(),
    ]);

    setMeta(currentMeta ?? null);
    setEmployees(emps);
    setSites(sts);
    if (emps.length > 0 && !selectedEmpId) setSelectedEmpId(emps[0].id);
    if (sts.length > 0 && !selectedSiteId) setSelectedSiteId(sts[0].id);

    const openMap: Record<string, LocalDtrEntry> = {};
    for (const d of allDtrs) {
      if (d.source === 'GUARD_PORTAL' && d.shiftStart === d.shiftEnd) {
        openMap[d.employeeId] = d;
      }
    }
    setActiveShifts(openMap);
  }

  useEffect(() => {
    setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);

    loadGuardState();
    refreshGps();

    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  async function handleDutyAction(action: 'TIME_IN' | 'TIME_OUT' | 'EXTEND_NO_RELIEVER') {
    const employee = employees.find((e) => e.id === selectedEmpId);
    const site = sites.find((s) => s.id === selectedSiteId);
    if (!meta || !employee || !site) return;

    setBusy(true);
    const freshGps = await captureOfflineGps(3500);
    setGps(freshGps);

    const res = await recordGuardDutyPunch({
      action,
      meta,
      employee,
      site,
      openShift: activeShifts[employee.id],
      gps: freshGps,
      scheduledStartHour,
    });

    setBanner({ ok: res.ok, text: res.message });
    setBusy(false);
    if (res.ok) await loadGuardState();
  }

  return (
    <main className="min-h-screen bg-surface px-4 py-6 text-ink">
      <div className="mx-auto max-w-xl space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-card px-5 py-4 shadow-xs">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-accent" />
            <div>
              <h1 className="text-base font-bold text-ink">Guard Duty Portal</h1>
              <p className="text-xs text-ink-muted">{meta?.organizationName ?? 'Offline Field App'}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                isOnline
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
              }`}
            >
              {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              {isOnline ? 'Online' : 'Offline'}
            </span>
            <Link
              href="/sandbox"
              className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-medium text-ink transition hover:border-accent"
            >
              Outbox
            </Link>
          </div>
        </header>

        {banner && (
          <div
            className={`rounded-xl border px-4 py-3 text-xs font-medium ${
              banner.ok
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                : 'border-red-500/40 bg-red-500/15 text-red-800 dark:text-red-200'
            }`}
          >
            {banner.text}
          </div>
        )}

        <GuardAuthCard
          employees={employees}
          selectedEmpId={selectedEmpId}
          onSelectEmployee={(id) => {
            setSelectedEmpId(id);
            setUnlocked(false);
            setBanner(null);
          }}
          unlocked={unlocked}
          onUnlock={() => setUnlocked(true)}
          onLock={() => setUnlocked(false)}
        />

        <ShiftDutyPanel
          sites={sites}
          selectedSiteId={selectedSiteId}
          onSelectSite={setSelectedSiteId}
          scheduledStartHour={scheduledStartHour}
          onChangeScheduleHour={setScheduledStartHour}
          openShift={activeShifts[selectedEmpId]}
          gps={gps}
          onRefreshGps={refreshGps}
          unlocked={unlocked}
          busy={busy}
          onAction={handleDutyAction}
        />
      </div>
    </main>
  );
}
