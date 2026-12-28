import Link from 'next/link';
import { eq } from 'drizzle-orm';
import { Shield, ShieldCheck, Store } from 'lucide-react';
import { db, organizations } from '@/modules/payroll/db';
import { getCurrentUser } from '@/modules/payroll/auth/session';
import { startTrial } from '@/modules/demo/trial-actions';
import { FormTurnstile } from '@/components/security/Turnstile';
import { TrialChoiceButton } from '@/components/demo/TrialChoiceButton';
import { DemoShell } from '@/components/demo/DemoShell';

const ERRORS: Record<string, string> = {
  bot: 'Please wait for the security check to finish, then try again.',
  full: 'The demo is full right now. Please register instead.',
  limit: 'Too many trials from your network. Please register instead.',
};
const CHOICES = [
  { type: 'AGENCY', label: 'Security agency', hint: 'Guards, shifts and posts', Icon: Shield },
  { type: 'BUSINESS', label: 'Store or company', hint: 'Staff PIN kiosk and branches', Icon: Store },
];

export default async function DemoPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const user = await getCurrentUser();
  const [org] = user ? await db.select().from(organizations).where(eq(organizations.id, user.organizationId)) : [];

  return (
    <DemoShell>
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-accent text-accent-ink shadow-md">
          <ShieldCheck className="h-8 w-8" />
        </span>
        <h1 className="text-2xl font-bold tracking-tight">Try PHPayroll</h1>
        {error && <p role="alert" className="text-sm font-semibold">{ERRORS[error] ?? 'Something went wrong. Please try again.'}</p>}
        {user && !org?.isTrial ? (
          <Link href="/payroll" className="block underline">You are logged in. Go to your dashboard</Link>
        ) : (
          <>
            <p className="text-base">Free to try, no email needed. Your trial is kept online for 7 days.</p>
            {org && <Link href="/payroll" className="block rounded-xl bg-accent py-3 text-sm font-bold text-accent-ink">Continue my trial</Link>}
            <h2 className="text-sm font-semibold">{org ? 'Or start a new trial' : 'What kind of business do you run?'}</h2>
            <form action={startTrial} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                {CHOICES.map(({ type, label, hint, Icon }) => (
                  <div key={type} data-slide={type === 'AGENCY' ? 0 : 1}>
                    <TrialChoiceButton type={type} label={label} hint={hint} icon={<Icon className="h-6 w-6" />} replaces={Boolean(org)} />
                  </div>
                ))}
              </div>
              <FormTurnstile />
            </form>
            <p className="text-sm text-ink-muted">
              Already have an account? <Link href="/login" className="text-accent underline">Log in or register</Link>
            </p>
          </>
        )}
    </DemoShell>
  );
}
