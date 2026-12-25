// src/app/guard/components/ShiftDutyPanel.tsx
'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, Clock, LogIn, LogOut, MapPin, ShieldAlert } from 'lucide-react';
import type { LocalClientSite, LocalDtrEntry } from '@/modules/offline/db';
import { evaluateGracePeriod, type GpsReading } from '@/modules/offline/guard-punch';

interface ShiftDutyPanelProps {
  sites: LocalClientSite[];
  selectedSiteId: string;
  onSelectSite: (siteId: string) => void;
  scheduledStartHour: number;
  onChangeScheduleHour: (hour: number) => void;
  openShift?: LocalDtrEntry;
  gps: GpsReading;
  onRefreshGps: () => void;
  unlocked: boolean;
  busy: boolean;
  onAction: (action: 'TIME_IN' | 'TIME_OUT' | 'EXTEND_NO_RELIEVER') => void;
}

export function ShiftDutyPanel({
  sites,
  selectedSiteId,
  onSelectSite,
  scheduledStartHour,
  onChangeScheduleHour,
  openShift,
  gps,
  onRefreshGps,
  unlocked,
  busy,
  onAction,
}: ShiftDutyPanelProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const site = sites.find((s) => s.id === selectedSiteId);
  const grace = evaluateGracePeriod(now, scheduledStartHour, 10);

  const elapsedHours = openShift
    ? (now.getTime() - new Date(openShift.shiftStart).getTime()) / 3600000
    : 0;

  return (
    <section className="space-y-4 rounded-2xl border border-line bg-card p-5 shadow-xs">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
          2. Post Duty &amp; Shift Rules
        </span>
        <button
          type="button"
          onClick={onRefreshGps}
          className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-ink transition hover:border-accent"
        >
          <MapPin className="h-3 w-3 text-accent" />
          {gps.lat !== null ? `${gps.lat}, ${gps.lng}` : 'GPS Offline/Pending'}
        </button>
      </div>

      {/* Site & Shift Schedule */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="text-xs font-medium text-ink-muted">Assigned Client Post</label>
          <select
            value={selectedSiteId}
            disabled={Boolean(openShift)}
            onChange={(e) => onSelectSite(e.target.value)}
            className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none disabled:opacity-60"
          >
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.siteName}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-medium text-ink-muted">Scheduled Shift Start</label>
          <select
            value={scheduledStartHour}
            disabled={Boolean(openShift)}
            onChange={(e) => onChangeScheduleHour(Number(e.target.value))}
            className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none disabled:opacity-60"
          >
            <option value={6}>06:00 AM (12-Hr Day Post)</option>
            <option value={18}>06:00 PM (12-Hr Night Post)</option>
            <option value={8}>08:00 AM (8-Hr Store/Office)</option>
          </select>
        </div>
      </div>

      {/* Live Grace Period / Active Duty Status Box */}
      <div className="rounded-xl border border-line bg-surface p-4">
        <div className="flex items-center justify-between text-xs text-ink-muted">
          <span className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-accent" />
            {now.toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </span>
          <span>
            {site?.requiresReliever ? 'Reliever Required (24h Max Holdover)' : 'Standard Shift'}
          </span>
        </div>

        {openShift ? (
          <div className="mt-2">
            <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
              ON POST • Elapsed: {elapsedHours.toFixed(2)} hr(s)
            </p>
            <p className="text-xs text-ink-muted">
              Clocked in at{' '}
              {new Date(openShift.shiftStart).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
          </div>
        ) : (
          <div className="mt-2 flex items-center gap-2">
            {grace.status === 'LATE' ? (
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            ) : (
              <Clock className="h-4 w-4 text-accent" />
            )}
            <span
              className={`text-sm font-semibold ${
                grace.status === 'LATE'
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {grace.label}
            </span>
          </div>
        )}
      </div>

      {/* Primary Action Buttons */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          disabled={!unlocked || busy || Boolean(openShift)}
          onClick={() => onAction('TIME_IN')}
          className="flex items-center justify-center gap-2 rounded-xl bg-accent py-3.5 text-sm font-bold text-accent-ink transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
        >
          <LogIn className="h-4 w-4" />
          Clock In
        </button>

        <button
          type="button"
          disabled={!unlocked || busy || !openShift}
          onClick={() => onAction('TIME_OUT')}
          className="flex items-center justify-center gap-2 rounded-xl border border-line bg-surface py-3.5 text-sm font-bold text-ink transition hover:border-accent disabled:cursor-not-allowed disabled:opacity-40"
        >
          <LogOut className="h-4 w-4" />
          Clock Out
        </button>
      </div>

      {/* 24-Hour No-Reliever Extension Rule */}
      {openShift && site?.requiresReliever && (
        <button
          type="button"
          disabled={!unlocked || busy || elapsedHours >= 24}
          onClick={() => onAction('EXTEND_NO_RELIEVER')}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 py-2.5 text-xs font-semibold text-amber-800 hover:bg-amber-500/25 disabled:opacity-40 dark:text-amber-200"
        >
          <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          No Reliever Arrived — Extend Continuous Duty (Up to 24h Max)
        </button>
      )}
    </section>
  );
}
