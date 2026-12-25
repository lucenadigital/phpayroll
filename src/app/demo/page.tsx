import Link from 'next/link';
import { eq } from 'drizzle-orm';
import { db, organizations } from '@/modules/payroll/db';
import { getCurrentUser } from '@/modules/payroll/auth/session';
import { startTrial } from '@/modules/demo/trial-actions';
import { TrialChoiceButton } from '@/components/demo/TrialChoiceButton';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

const CHOICES = [['AGENCY', 'Security agency'], ['BUSINESS', 'Store or company']] as const;

export default async function DemoPage({ searchParams }: { searchParams: Promise<{ full?: string }> }) {
  const { full } = await searchParams;
  const user = await getCurrentUser();
  const [org] = user ? await db.select().from(organizations).where(eq(organizations.id, user.organizationId)) : [];

  return (
    <main className="flex min-h-screen items-center justify-center bg-surface p-4 text-ink">
      <div className="w-full max-w-md space-y-4 rounded-2xl border border-line bg-card p-6 text-center">
        <div className="flex justify-end"><ThemeToggle /></div>
        <h1 className="text-xl font-bold">Try PHPayroll</h1>
        {full && <p className="text-sm">The demo is full right now. Please register instead.</p>}
        {user && !org?.isTrial ? (
          <Link href="/payroll" className="block underline">You are logged in. Go to your dashboard</Link>
        ) : (
          <>
            <p className="text-base">Free to try, no email needed. Your trial is kept online for 7 days.</p>
            {org && <Link href="/payroll" className="block rounded-xl bg-accent py-3 text-sm font-bold text-accent-ink">Continue my trial</Link>}
            <h2 className="text-lg font-bold">{org ? 'Or start a new trial' : 'What kind of business do you run?'}</h2>
            <div className="grid grid-cols-2 gap-3">
              {CHOICES.map(([type, label]) => (
                <form key={type} action={startTrial}>
                  <input type="hidden" name="type" value={type} />
                  <TrialChoiceButton label={label} replaces={Boolean(org)} />
                </form>
              ))}
            </div>
            <Link href="/login" className="block text-xs text-ink-muted underline">Log in or register</Link>
          </>
        )}
      </div>
    </main>
  );
}
