// src/app/kiosk/components/PinPad.tsx
'use client';

import { CheckCircle2, XCircle, Delete, LogIn, LogOut } from 'lucide-react';

interface PinPadProps {
  employeeName: string;
  pin: string;
  onDigit: (digit: string) => void;
  onClear: () => void;
  onBackspace: () => void;
  onPunch: (action: 'TIME_IN' | 'TIME_OUT') => void;
  isClockedIn: boolean;
  feedback: { type: 'ok' | 'err'; text: string } | null;
}

export function PinPad({
  employeeName,
  pin,
  onDigit,
  onClear,
  onBackspace,
  onPunch,
  isClockedIn,
  feedback,
}: PinPadProps) {
  return (
    <section className="flex flex-col justify-between rounded-2xl border border-line bg-card p-5 shadow-xs">
      <div>
        <div className="mb-4 text-center">
          <p className="text-xs text-ink-muted">Enter 4-Digit PIN for</p>
          <p className="text-lg font-bold text-ink">{employeeName}</p>
        </div>

        {/* PIN Dots */}
        <div className="mb-5 flex justify-center gap-3">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`flex h-12 w-12 items-center justify-center rounded-xl border text-xl font-bold ${
                pin.length > idx
                  ? 'border-accent bg-accent-soft/50 text-ink'
                  : 'border-line bg-surface text-ink-muted'
              }`}
            >
              {pin.length > idx ? '•' : ''}
            </div>
          ))}
        </div>

        {feedback && (
          <div
            className={`mb-4 flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium ${
              feedback.type === 'ok'
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                : 'border-red-500/40 bg-red-500/15 text-red-800 dark:text-red-200'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Numeric Keypad */}
        <div className="grid grid-cols-3 gap-2.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => onDigit(digit)}
              className="h-14 rounded-xl border border-line bg-surface text-xl font-bold text-ink transition hover:border-accent active:scale-95"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            onClick={onClear}
            className="h-14 rounded-xl border border-line bg-surface text-xs font-semibold uppercase tracking-wider text-ink-muted hover:border-accent hover:text-ink"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => onDigit('0')}
            className="h-14 rounded-xl border border-line bg-surface text-xl font-bold text-ink transition hover:border-accent active:scale-95"
          >
            0
          </button>
          <button
            type="button"
            onClick={onBackspace}
            aria-label="Backspace"
            className="flex h-14 items-center justify-center rounded-xl border border-line bg-surface text-ink-muted hover:border-accent hover:text-ink"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Time In / Time Out Actions */}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onPunch('TIME_IN')}
          disabled={pin.length !== 4 || isClockedIn}
          className="flex items-center justify-center gap-2 rounded-xl bg-accent py-3.5 text-sm font-bold text-accent-ink transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
        >
          <LogIn className="h-4 w-4" />
          Time In
        </button>
        <button
          type="button"
          onClick={() => onPunch('TIME_OUT')}
          disabled={pin.length !== 4 || !isClockedIn}
          className="flex items-center justify-center gap-2 rounded-xl border border-line bg-surface py-3.5 text-sm font-bold text-ink transition hover:border-accent disabled:cursor-not-allowed disabled:opacity-40"
        >
          <LogOut className="h-4 w-4" />
          Time Out
        </button>
      </div>
    </section>
  );
}
