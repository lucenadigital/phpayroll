// src/app/kiosk/page.tsx
'use client';

import { useEffect, useRef, useState } from 'react';
import {
  offlineDb,
  type LocalClientSite,
  type LocalDtrEntry,
  type LocalEmployee,
  type LocalWorkspaceMeta,
} from '@/modules/offline/db';
import { initGuestSandbox } from '@/modules/offline/sandbox';
import { recordKioskPunch } from '@/modules/offline/kiosk-punch';
import { PinPad } from './components/PinPad';
import { StaffSelector } from './components/StaffSelector';
import { SelfieCapture, type SelfieCaptureHandle } from './components/SelfieCapture';
import { KioskClockAndLog, KioskHeader, type RecentPunch } from './components/KioskStatusPanel';

export default function KioskPortalPage() {
  const [meta, setMeta] = useState<LocalWorkspaceMeta | null>(null);
  const [employees, setEmployees] = useState<LocalEmployee[]>([]);
  const [sites, setSites] = useState<LocalClientSite[]>([]);
  const [selectedSiteId, setSelectedSiteId] = useState('');
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [pin, setPin] = useState('');
  const [activeShifts, setActiveShifts] = useState<Record<string, LocalDtrEntry>>({});
  const [recentPunches, setRecentPunches] = useState<RecentPunch[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const selfieRef = useRef<SelfieCaptureHandle | null>(null);

  async function loadKioskData() {
    let currentMeta = await offlineDb.workspaceMeta.get('active_workspace');
    if (!currentMeta) {
      await initGuestSandbox('BUSINESS');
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
    if (sts.length > 0 && !selectedSiteId) setSelectedSiteId(sts[0].id);
    if (emps.length > 0 && !selectedEmpId) setSelectedEmpId(emps[0].id);

    const openMap: Record<string, LocalDtrEntry> = {};
    for (const d of allDtrs) {
      if (d.source === 'KIOSK_PORTAL' && d.shiftStart === d.shiftEnd) {
        openMap[d.employeeId] = d;
      }
    }
    setActiveShifts(openMap);
  }

  useEffect(() => {
    loadKioskData();
  }, []);

  async function handlePunch(action: 'TIME_IN' | 'TIME_OUT') {
    const employee = employees.find((e) => e.id === selectedEmpId);
    const site = sites.find((s) => s.id === selectedSiteId);
    if (!meta || !employee || !site) {
      setFeedback({ type: 'err', text: 'Select an employee and branch first.' });
      return;
    }

    const res = await recordKioskPunch({
      action,
      pin,
      meta,
      employee,
      site,
      openShift: activeShifts[employee.id],
      selfieDataUrl: selfieRef.current?.snap() ?? null,
    });

    setFeedback({ type: res.ok ? 'ok' : 'err', text: res.message });
    if (res.punchLog) {
      setRecentPunches((prev) => [res.punchLog!, ...prev.slice(0, 4)]);
    }
    setPin('');
    if (res.ok) await loadKioskData();
  }

  const selectedEmp = employees.find((e) => e.id === selectedEmpId);

  return (
    <main className="min-h-screen bg-surface px-4 py-6 text-ink">
      <div className="mx-auto max-w-4xl space-y-5">
        <KioskHeader orgName={meta?.organizationName} />

        <div className="grid gap-5 md:grid-cols-2">
          <section className="space-y-4 rounded-2xl border border-line bg-card p-5 shadow-xs">
            <StaffSelector
              sites={sites}
              selectedSiteId={selectedSiteId}
              onSelectSite={setSelectedSiteId}
              employees={employees}
              selectedEmpId={selectedEmpId}
              onSelectEmployee={(id) => {
                setSelectedEmpId(id);
                setPin('');
                setFeedback(null);
              }}
              activeShifts={activeShifts}
            />
            {meta?.planTier === 'PRO' && (
              <SelfieCapture
                ref={selfieRef}
                onCameraError={(text) => setFeedback({ type: 'err', text })}
              />
            )}
            <KioskClockAndLog punches={recentPunches} />
          </section>

          <PinPad
            employeeName={selectedEmp ? `${selectedEmp.firstName} ${selectedEmp.lastName}` : 'Select Employee'}
            pin={pin}
            onDigit={(d) => pin.length < 4 && (setPin((p) => p + d), setFeedback(null))}
            onClear={() => (setPin(''), setFeedback(null))}
            onBackspace={() => (setPin((p) => p.slice(0, -1)), setFeedback(null))}
            onPunch={handlePunch}
            isClockedIn={Boolean(selectedEmpId && activeShifts[selectedEmpId])}
            feedback={feedback}
          />
        </div>
      </div>
    </main>
  );
}
