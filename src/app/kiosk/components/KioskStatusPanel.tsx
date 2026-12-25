// src/app/kiosk/components/KioskStatusPanel.tsx
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Clock, ShieldCheck, Wifi, WifiOff } from 'lucide-react';

export interface RecentPunch {
  id: string;
  name: string;
  action: 'TIME IN' | 'TIME OUT';
  time: string;
}

export function KioskHeader({ orgName }: { orgName?: string }) {
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-card px-5 py-4 shadow-xs">
      <div>
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-accent" />
          <h1 className="text-base font-bold text-ink">{orgName ?? 'Store / Branch Kiosk'}</h1>
        </div>
        <p className="mt-0.5 text-xs text-ink-muted">
          Offline-First Counter Check-In • Tamper-Signed Ledger
        </p>
      </div>
      <div className="flex items-center gap-3">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
            isOnline
              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
          }`}
        >
          {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
          {isOnline ? 'Online' : 'Offline Mode'}
        </span>
        <Link
          href="/sandbox"
          className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:border-accent"
        >
          Outbox &amp; Sync
        </Link>
      </div>
    </header>
  );
}

export function KioskClockAndLog({ punches }: { punches: RecentPunch[] }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <>
      <div className="rounded-xl border border-line bg-surface p-4 text-center">
        <div className="flex items-center justify-center gap-1.5 text-xs uppercase tracking-wider text-ink-muted">
          <Clock className="h-3.5 w-3.5 text-accent" />
          {now.toLocaleDateString('en-PH', {
            weekday: 'long',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })}
        </div>
        <p className="mt-1 font-mono text-3xl font-bold tracking-tight text-ink">
          {now.toLocaleTimeString('en-PH', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })}
        </p>
      </div>

      <div className="border-t border-line pt-3">
        <p className="mb-2 text-xs font-medium uppercase tracking-wider text-ink-muted">
          Recent Counter Punches
        </p>
        {punches.length === 0 ? (
          <p className="text-xs text-ink-muted">
            No punches yet. (Demo PINs: 1234 Juan, 5678 Maria)
          </p>
        ) : (
          <ul className="space-y-1.5 text-xs">
            {punches.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between rounded-lg border border-line bg-surface px-3 py-1.5"
              >
                <span className="font-medium text-ink">{p.name}</span>
                <span className="font-mono text-ink-muted">
                  {p.action} • {p.time}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
