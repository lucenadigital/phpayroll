import { Suspense } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { Shield } from 'lucide-react';
import { db, users } from '@/modules/payroll/db';
import { getCurrentUser } from '@/modules/payroll/auth/session';
import { LoginForm } from '@/components/auth/LoginForm';

async function LoginContent() {
  await connection();

  const currentUser = await getCurrentUser();
  if (currentUser) {
    redirect(currentUser.role === 'EMPLOYEE' ? '/portal' : '/payroll');
  }

  const existingUsers = await db.select({ id: users.id }).from(users).limit(1);
  const isFirstSetup = existingUsers.length === 0;

  return (
    <div className="ui-animate-in w-full max-w-md rounded-2xl border border-line bg-card p-6 shadow-sm sm:p-8">
      <div className="mb-6 flex flex-col items-center text-center">
        <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-accent-ink">
          <Shield className="h-5 w-5" />
        </span>
        <h1 className="text-xl font-bold tracking-tight text-ink">
          {isFirstSetup ? 'Initialize PHPayroll' : 'Sign in to PHPayroll'}
        </h1>
        <p className="mt-1 text-xs text-ink-muted">
          {isFirstSetup
            ? 'No accounts exist yet. Create your primary Administrator account to get started.'
            : 'Enter your credentials to access payroll, timekeeping, or your employee portal.'}
        </p>
      </div>

      <LoginForm isFirstSetup={isFirstSetup} />
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-surface px-4 py-12">
      <Suspense fallback={<div className="text-xs text-ink-muted">Checking workspace status...</div>}>
        <LoginContent />
      </Suspense>
    </main>
  );
}
