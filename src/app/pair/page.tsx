'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { pairThisDevice } from '@/modules/devices/pair-local';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

export default function PairPage() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function pair() {
    setBusy(true);
    setError('');
    try {
      const result = await pairThisDevice(code);
      if ('path' in result) return router.push('/clock');
      setError(result.error);
    } catch {
      setError('Pairing failed. Check your internet connection and get a new code.');
    }
    setBusy(false);
  }

  const button = 'rounded-xl bg-accent py-3 text-sm font-bold text-accent-ink hover:bg-accent-hover disabled:opacity-40';
  return (
    <main className="flex min-h-screen items-center justify-center bg-surface p-4 text-ink">
      <div className="w-full max-w-sm space-y-4 rounded-2xl border border-line bg-card p-6">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold">Pair this device</h1>
          <ThemeToggle />
        </div>
        <p className="text-xs text-ink-muted">Enter the code from your admin. Sample data on this device will be replaced.</p>
        <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={10} placeholder="10-character code"
          className="w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-center font-mono tracking-widest" />
        {error && <p className="text-xs text-red-600 dark:text-red-300">{error}</p>}
        <button type="button" disabled={busy || code.length !== 10} onClick={pair} className={`w-full ${button}`}>
          {busy ? 'Pairing...' : 'Pair'}
        </button>
      </div>
    </main>
  );
}
