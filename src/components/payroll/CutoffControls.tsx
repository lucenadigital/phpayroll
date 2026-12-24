'use client';

import { askConfirm, showAlert, showToast } from '@/components/ui/Dialog';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, CheckCircle2, Calendar } from 'lucide-react';
import { finalizePayrollRun } from '@/modules/payroll/actions/payroll-runs';

interface Props {
  cutoffStart: string;
  cutoffEnd: string;
  employeeId: string;
  isLocked: boolean;
  lockedPayDate?: string;
}

export function CutoffControls({ cutoffStart, cutoffEnd, employeeId, isLocked, lockedPayDate }: Props) {
  const router = useRouter();
  const [start, setStart] = useState(cutoffStart);
  const [end, setEnd] = useState(cutoffEnd);
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);

  function applyRange(newStart: string, newEnd: string) {
    setStart(newStart);
    setEnd(newEnd);
    router.push(`/payroll?employeeId=${employeeId}&start=${newStart}&end=${newEnd}`);
  }

  async function handleFinalize() {
    const ok = await askConfirm(`Finalize and lock ${start} to ${end}? This cannot be undone.`, 'Finalize');
    if (!ok) return;
    setBusy(true);
    try {
      const result = await finalizePayrollRun({ cutoffStart: start, cutoffEnd: end, payDate });
      if (result?.error) await showAlert(result.error);
      else showToast('Payroll locked');
    } catch (err) {
      await showAlert(err instanceof Error ? err.message : 'Unable to lock payroll run.');
    } finally {
      setBusy(false);
    }
  }

  const ym = start.slice(0, 7); // e.g., "2026-12"
  const lastDay = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).getDate();

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-card p-3.5 shadow-xs">
      {/* Flexible Cutoff Date Inputs + Quick Presets */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1 font-semibold text-ink-muted">
          <Calendar className="h-3.5 w-3.5" />
          Cutoff:
        </span>
        <input
          type="date"
          value={start}
          onChange={(e) => applyRange(e.target.value, end)}
          className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs"
        />
        <span className="text-ink-muted">to</span>
        <input
          type="date"
          value={end}
          onChange={(e) => applyRange(start, e.target.value)}
          className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs"
        />

        <div className="flex items-center gap-1 pl-1">
          <button
            type="button"
            onClick={() => applyRange(`${ym}-01`, `${ym}-15`)}
            className="rounded border border-line bg-surface px-2 py-1 text-[11px] hover:opacity-80"
          >
            1st–15th
          </button>
          <button
            type="button"
            onClick={() => applyRange(`${ym}-16`, `${ym}-${String(lastDay).padStart(2, '0')}`)}
            className="rounded border border-line bg-surface px-2 py-1 text-[11px] hover:opacity-80"
          >
            16th–End
          </button>
        </div>
      </div>

      {/* Pay Release Date & Finalize Lock Action */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {isLocked ? (
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            Cutoff Locked • Pay Date: {lockedPayDate}
          </span>
        ) : (
          <>
            <label className="flex items-center gap-1.5 text-ink-muted">
              <span>Pay Release:</span>
              <input
                type="date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-ink"
              />
            </label>
            <button
              type="button"
              disabled={busy}
              onClick={handleFinalize}
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-1.5 font-medium text-white transition hover:bg-accent-hover disabled:opacity-50"
            >
              <Lock className="h-3.5 w-3.5" />
              {busy ? 'Locking...' : 'Finalize & Lock Cutoff'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
