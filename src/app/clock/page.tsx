'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { offlineDb, type LocalWorkspaceMeta } from '@/modules/offline/db';
import { KioskPortal } from '@/components/portals/KioskPortal';
import { SetupScreen } from '@/components/ui/SetupScreen';
import { GuardPortal } from '@/components/portals/GuardPortal';

export default function ClockPage() {
  // undefined = still reading this device, null = nothing set up yet
  const [meta, setMeta] = useState<LocalWorkspaceMeta | null | undefined>(undefined);

  useEffect(() => {
    offlineDb.workspaceMeta.get('active_workspace').then((m) => setMeta(m ?? null));
  }, []);

  if (meta === undefined) return <main className="min-h-screen bg-surface" />;
  if (meta) return meta.businessType === 'BUSINESS' ? <KioskPortal /> : <GuardPortal />;

  return (
    <SetupScreen title="Set up this device">
      <div>
        <Link href="/pair" className="block rounded-xl bg-accent py-3 text-sm font-bold text-accent-ink hover:bg-accent-hover">Pair this device</Link>
        <p className="mt-1 text-xs text-ink-muted">For your company's phone or tablet. You need a code from your admin.</p>
      </div>
      <div>
        <Link href="/demo" className="block rounded-xl border border-line py-3 text-sm font-semibold hover:border-accent">Try the demo</Link>
        <p className="mt-1 text-xs text-ink-muted">Look around first, with sample data.</p>
      </div>
    </SetupScreen>
  );
}
