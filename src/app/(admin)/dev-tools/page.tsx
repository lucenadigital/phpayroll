'use client';

import { askConfirm } from '@/components/ui/Dialog';
import { useState } from 'react';
import demoSeed from '@/data/demo-seed.json';
import { buildDec1To23Seed } from '@/data/full-cutoff-generator';
import { clearOrgData, exportOrgJson, importSeedJson } from '@/modules/payroll/actions/dev-seed';

export default function HiddenDevToolsPage() {
  const [jsonText, setJsonText] = useState(() => JSON.stringify(buildDec1To23Seed(), null, 2));
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleImport(wipeFirst = false) {
    if (wipeFirst && !(await askConfirm('Delete all data in this company and load test data?', 'Delete'))) return;
    setBusy(true);
    setStatus(wipeFirst ? 'Clearing old test data & importing Dec 1–23 shifts...' : 'Importing JSON into Neon...');
    try {
      if (wipeFirst) await clearOrgData();
      await importSeedJson(jsonText);
      setStatus('Success! 3 stores, 6 guards, Dec 8 Special Holiday & Dec 1–23 (7PM–7AM + 24hr swap) imported.');
    } catch (err) {
      setStatus(`Error: ${err instanceof Error ? err.message : 'Invalid JSON'}`);
    } finally {
      setBusy(false);
    }
  }

  async function handleExport() {
    setBusy(true);
    setStatus('Exporting Neon data...');
    try {
      const exported = await exportOrgJson();
      setJsonText(exported);
      setStatus('Exported current Neon workspace JSON below.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-4xl space-y-4">
      <header>
        <h1 className="text-xl font-bold">Hidden Dev Tools • JSON Seed & Backup</h1>
        <p className="text-xs text-ink-muted">
          Load 134 realistic Dec 1–23 (7PM–7AM + 24hr reliever swap) shifts across 6 guards & 3 stores in 1 click
        </p>
      </header>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => handleImport(true)}
          className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-50"
        >
          Reset & Import Dec 1–23 Seed (Recommended)
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => handleImport(false)}
          className="rounded-lg border border-line bg-card px-4 py-2 text-xs font-medium hover:bg-surface disabled:opacity-50"
        >
          Append JSON to Neon
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={handleExport}
          className="rounded-lg border border-line bg-card px-4 py-2 text-xs font-medium hover:bg-surface disabled:opacity-50"
        >
          Export Neon JSON
        </button>
        <button
          type="button"
          onClick={() => setJsonText(JSON.stringify(buildDec1To23Seed(), null, 2))}
          className="rounded-lg border border-line bg-card px-3 py-2 text-xs text-ink-muted hover:text-ink"
        >
          Load Dec 1–23 JSON
        </button>
        <button
          type="button"
          onClick={() => setJsonText(JSON.stringify(demoSeed, null, 2))}
          className="rounded-lg border border-line bg-card px-3 py-2 text-xs text-ink-muted hover:text-ink"
        >
          Load Quick 2-Day JSON
        </button>
      </div>

      {status && (
        <p className="rounded-lg border border-line bg-card px-3 py-2 text-xs font-medium">{status}</p>
      )}

      <textarea
        rows={18}
        value={jsonText}
        onChange={(e) => setJsonText(e.target.value)}
        className="w-full rounded-xl border border-line bg-card p-3 font-mono text-xs"
      />
    </main>
  );
}
