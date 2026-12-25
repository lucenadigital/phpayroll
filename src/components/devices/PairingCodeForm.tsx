'use client';

import { useActionState } from 'react';
import { createPairingCode } from '@/modules/devices/actions';

export function PairingCodeForm({ sites }: { sites: { id: string; siteName: string }[] }) {
  const [code, action, pending] = useActionState(createPairingCode, '');
  const field = 'rounded-lg border border-line bg-surface px-3 py-2 text-sm';
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input name="name" placeholder="Device name" required className={field} />
      <select name="siteId" required className={field}>
        {sites.map((s) => <option key={s.id} value={s.id}>{s.siteName}</option>)}
      </select>
      <button disabled={pending} className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-accent-ink">Get code</button>
      {code && <p className="w-full text-sm">Enter <strong className="font-mono text-lg">{code}</strong> on the device at /pair within 10 minutes.</p>}
    </form>
  );
}
