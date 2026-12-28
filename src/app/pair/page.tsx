'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { SetupScreen } from '@/components/ui/SetupScreen';
import { pairThisDevice } from '@/modules/devices/pair-local';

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
    <SetupScreen title="Pair this device">
        <ol className="list-decimal space-y-1 pl-5 text-left text-sm">
          <li>Your admin opens <strong>Devices</strong> in the dashboard.</li>
          <li>They press <strong>Get code</strong>.</li>
          <li>Type the code here within 10 minutes.</li>
        </ol>
        <p className="text-xs text-ink-muted">Sample data on this device will be replaced.</p>
        <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={10} placeholder="10-character code"
          className="w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-center font-mono tracking-widest" />
        {error && <p className="text-xs text-red-600 dark:text-red-300">{error}</p>}
        <button type="button" disabled={busy || code.length !== 10} onClick={pair} className={`w-full ${button}`}>
          {busy ? 'Pairing...' : 'Pair'}
        </button>
    </SetupScreen>
  );
}
