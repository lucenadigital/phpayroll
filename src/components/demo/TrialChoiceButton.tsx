'use client';

import { useFormStatus } from 'react-dom';
import { Loader2 } from 'lucide-react';
import { ConfirmButton } from '@/components/ui/ConfirmButton';

export function TrialChoiceButton({ label, replaces }: { label: string; replaces: boolean }) {
  const { pending } = useFormStatus();
  const className = 'flex min-h-24 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-line p-4 text-base font-semibold transition hover:border-accent hover:bg-accent-soft active:scale-95 disabled:border-accent disabled:bg-accent-soft';
  const content = pending ? (
    <>
      <Loader2 className="h-6 w-6 animate-spin" />
      <span className="text-sm" role="status">Setting up your dashboard...</span>
    </>
  ) : label;

  return replaces ? (
    <ConfirmButton message="Start over? Your current trial and everything in it will be deleted." confirmLabel="Start over"
      className={className} disabled={pending}>
      {content}
    </ConfirmButton>
  ) : (
    <button className={className} disabled={pending}>{content}</button>
  );
}
