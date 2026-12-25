import Link from 'next/link';
import { RegisterTrialForm } from '@/components/demo/RegisterTrialForm';
import { requireRole } from '@/modules/payroll/auth/session';

export default async function RegisterTrialPage() {
  await requireRole(['ADMIN']);
  return (
    <main className="flex min-h-screen items-center justify-center bg-surface p-4 text-ink">
      <div className="w-full max-w-md space-y-4 rounded-2xl border border-line bg-card p-6">
        <h1 className="text-xl font-bold">Keep your workspace</h1>
        <RegisterTrialForm />
        <Link href="/payroll" className="block text-center text-xs text-ink-muted underline">Keep trying first</Link>
      </div>
    </main>
  );
}
