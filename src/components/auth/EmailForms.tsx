'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { SuggestPassword } from '@/components/auth/SuggestPassword';
import { requestPasswordReset, resendVerification, resetPassword, verifyEmail } from '@/modules/auth-email/actions';

const ACTIONS = { forgot: requestPasswordReset, reset: resetPassword, verify: verifyEmail };
const TEXT = {
  forgot: { title: 'Forgot password', button: 'Send reset link' },
  reset: { title: 'Choose a new password', button: 'Change password' },
  verify: { title: 'Verify your email', button: 'Verify email' },
};

export function EmailForm({ kind, token }: { kind: keyof typeof ACTIONS; token?: string }) {
  const [message, action, pending] = useActionState(ACTIONS[kind], '');
  const field = 'w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm';
  return (
    <main className="flex min-h-screen items-center justify-center bg-surface p-4 text-ink">
      <form action={action} className="w-full max-w-sm space-y-3 rounded-2xl border border-line bg-card p-6 text-center">
        <h1 className="text-lg font-bold">{TEXT[kind].title}</h1>
        {token && <input type="hidden" name="token" value={token} />}
        {kind === 'forgot' && <input name="email" type="email" required placeholder="Your email" className={field} />}
        {kind === 'reset' && <input name="password" type="password" required minLength={10} autoComplete="new-password" placeholder="New password (10+ characters)" className={field} />}
        {kind === 'reset' && <SuggestPassword />}
        {message && <p role="status" className="text-sm">{message}</p>}
        <button disabled={pending} className="w-full rounded-xl bg-accent py-3 text-sm font-bold text-accent-ink disabled:opacity-60">
          {pending ? 'Please wait...' : TEXT[kind].button}
        </button>
        <Link href="/login" className="block text-xs text-ink-muted underline">Back to login</Link>
      </form>
    </main>
  );
}

export function VerifyBanner({ email }: { email: string }) {
  const [message, action, pending] = useActionState(resendVerification, '');
  return (
    <form action={action} className="border-b border-line bg-accent-soft px-4 py-2 text-center text-xs text-ink">
      Please verify {email}. {message || <button disabled={pending} className="font-bold underline">Resend email</button>}
    </form>
  );
}
