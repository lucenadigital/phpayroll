'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { offlineDb } from '@/modules/offline/db';
import { flushLocalToNeon } from '@/modules/offline/client-sync';

/** Syncs paired devices; demo devices get a link to the demo options. */
export function PortalBar({ onSynced }: { onSynced: () => void }) {
  const [status, setStatus] = useState<string | null>(null);
  const busy = useRef(false);
  const refresh = useRef(onSynced);
  refresh.current = onSynced;

  useEffect(() => {
    async function tick() {
      const meta = await offlineDb.workspaceMeta.get('active_workspace');
      if (!meta) return;
      if (meta.mode !== 'AUTHENTICATED' || busy.current) return;
      busy.current = true;
      const pending = () => offlineDb.outbox.where('status').equals('PENDING').count();
      try {
        if (navigator.onLine) {
          await flushLocalToNeon(meta.organizationId);
          refresh.current();
        }
        const left = await pending();
        setStatus(left ? `${left} waiting to sync` : 'All synced');
      } catch (err) {
        setStatus(`${await pending()} waiting: ${err instanceof Error ? err.message : 'sync failed'}`);
      }
      busy.current = false;
    }
    tick();
    const timer = setInterval(tick, 20_000);
    window.addEventListener('online', tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', tick);
    };
  }, []);

  if (status) return <span className="text-xs text-ink-muted">{status}</span>;
  return (
    <Link href="/demo" className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:border-accent">
      Demo options
    </Link>
  );
}
