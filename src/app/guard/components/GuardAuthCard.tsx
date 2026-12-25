// src/app/guard/components/GuardAuthCard.tsx
'use client';

import { useState } from 'react';
import { Fingerprint, KeyRound, ShieldCheck, Unlock } from 'lucide-react';
import type { LocalEmployee } from '@/modules/offline/db';
import {
  hasRegisteredBiometric,
  registerGuardBiometric,
  verifyGuardBiometric,
} from '@/modules/offline/guard-punch';
import { checkPin } from '@/modules/devices/pin';

interface GuardAuthCardProps {
  employees: LocalEmployee[];
  selectedEmpId: string;
  onSelectEmployee: (id: string) => void;
  unlocked: boolean;
  onUnlock: () => void;
  onLock: () => void;
}

export function GuardAuthCard({
  employees,
  selectedEmpId,
  onSelectEmployee,
  unlocked,
  onUnlock,
  onLock,
}: GuardAuthCardProps) {
  const [pin, setPin] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const guard = employees.find((e) => e.id === selectedEmpId);
  const bioLinked = guard ? hasRegisteredBiometric(guard.id) : false;

  async function handleBiometricUnlock() {
    if (!guard) return;
    if (!bioLinked) {
      const reg = await registerGuardBiometric(guard);
      setStatusMsg(reg.message);
      if (reg.ok) onUnlock();
      return;
    }

    const res = await verifyGuardBiometric(guard.id);
    setStatusMsg(res.message);
    if (res.ok) onUnlock();
  }

  async function handlePinUnlock(e: React.FormEvent) {
    e.preventDefault();
    if (!guard) return;
    if (await checkPin(pin, guard)) {
      setPin('');
      setStatusMsg(null);
      onUnlock();
    } else {
      setStatusMsg('Incorrect 4-digit PIN.');
      setPin('');
    }
  }

  return (
    <section className="rounded-2xl border border-line bg-card p-5 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
          1. Guard Device Identity
        </span>
        {unlocked && (
          <button
            type="button"
            onClick={onLock}
            className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-medium text-ink transition hover:border-accent"
          >
            <Unlock className="h-3.5 w-3.5 text-accent" />
            Lock Phone
          </button>
        )}
      </div>

      <select
        value={selectedEmpId}
        disabled={unlocked}
        onChange={(e) => {
          onSelectEmployee(e.target.value);
          setStatusMsg(null);
          setPin('');
        }}
        className="mt-2 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink focus:border-accent focus:outline-none disabled:opacity-60"
      >
        {employees.map((emp) => (
          <option key={emp.id} value={emp.id}>
            {emp.employeeCode} — {emp.firstName} {emp.lastName}
          </option>
        ))}
      </select>

      {unlocked ? (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-3 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>
            Verified as {guard?.firstName} {guard?.lastName} ({guard?.employeeCode})
          </span>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <button
            type="button"
            onClick={handleBiometricUnlock}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-3 text-sm font-bold text-accent-ink transition hover:bg-accent-hover"
          >
            <Fingerprint className="h-5 w-5" />
            {bioLinked ? 'Unlock with Fingerprint / Face' : 'Register & Unlock Biometrics'}
          </button>

          <form onSubmit={handlePinUnlock} className="flex gap-2">
            <div className="relative flex-1">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                placeholder="4-digit PIN"
                className="w-full rounded-xl border border-line bg-surface py-2.5 pl-9 pr-3 text-sm text-ink placeholder-ink-muted focus:border-accent focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={pin.length !== 4}
              className="rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-ink transition hover:border-accent disabled:opacity-40"
            >
              Unlock
            </button>
          </form>
        </div>
      )}

      {statusMsg && <p className="mt-2.5 text-xs text-amber-700 dark:text-amber-300">{statusMsg}</p>}
    </section>
  );
}
