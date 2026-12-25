'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { offlineDb, type LocalWorkspaceMeta } from '@/modules/offline/db';
import { KioskPortal } from '@/components/portals/KioskPortal';
import { GuardPortal } from '@/components/portals/GuardPortal';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

export default function ClockPage() {
  // undefined = still reading this device, null = nothing set up yet
  const [meta, setMeta] = useState<LocalWorkspaceMeta | null | undefined>(undefined);

  useEffect(() => {
    offlineDb.workspaceMeta.get('active_workspace').then((m) => setMeta(m ?? null));
  }, []);

  if (meta === undefined) return <main className="min-h-screen bg-surface" />;
  if (meta) return meta.businessType === 'BUSINESS' ? <KioskPortal /> : <GuardPortal />;

  return (
    <main className="flex min-h-screen items-center justify-center bg-surface p-4 text-ink">
      <div className="w-full max-w-sm space-y-3 rounded-2xl border border-line bg-card p-6 text-center">
        <div className="flex justify-end"><ThemeToggle /></div>
        <h1 className="text-lg font-bold">Set up this device</h1>
        <Link href="/pair" className="block rounded-xl bg-accent py-3 text-sm font-bold text-accent-ink hover:bg-accent-hover">Pair this device</Link>
        <Link href="/demo" className="block rounded-xl border border-line py-3 text-sm font-semibold hover:border-accent">Try the demo</Link>
      </div>
    </main>
  );
}
