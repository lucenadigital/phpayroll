'use client';

import { useFormStatus } from 'react-dom';
import { Loader2 } from 'lucide-react';
import { askConfirm } from '@/components/ui/Dialog';

export function TrialChoiceButton({ type, label, hint, icon, replaces }: { type: string; label: string; hint: string; icon: React.ReactNode; replaces: boolean }) {
  const { pending, data } = useFormStatus();
  const mine = pending && data?.get('type') === type;

  async function confirmFirst(e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    const button = e.currentTarget;
    const ok = await askConfirm('Start over? Your current trial and everything in it will be deleted.', 'Start over');
    if (ok) button.form?.requestSubmit(button);
  }

  return (
    <button name="type" value={type} disabled={pending} onClick={replaces ? confirmFirst : undefined}
      className={`flex min-h-36 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 p-4 text-base font-semibold transition hover:border-accent hover:bg-accent-soft active:scale-95 ${mine ? 'border-accent bg-accent-soft' : 'border-line'}`}>
      {mine ? (
        <>
          <Loader2 className="h-6 w-6 animate-spin" />
          <span className="text-sm" role="status">Setting up your dashboard...</span>
        </>
      ) : (
        <>
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent">{icon}</span>
          <span>{label}</span>
          <span className="text-xs font-normal text-ink-muted">{hint}</span>
        </>
      )}
    </button>
  );
}
