import { Suspense } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { Logo } from '@/components/site/Logo';
import { SiteLinks } from '@/components/site/SiteLinks';
import { BrandPanel } from '@/components/auth/BrandPanel';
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
    <div className="ui-animate-in w-full max-w-md">
      <div className="mb-7 flex flex-col items-center text-center">
        <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-accent text-accent-ink">
          <ShieldCheck className="h-8 w-8" />
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          {isFirstSetup ? 'Initialize PHPayroll' : 'Welcome to PHPayroll'}
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          {isFirstSetup
            ? 'Create your Administrator account to get started.'
            : 'Sign in to your workspace or register a new company account.'}
        </p>
      </div>

      <LoginForm isFirstSetup={isFirstSetup} />
      <div className="mt-6"><SiteLinks /></div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col bg-card lg:grid lg:grid-cols-2">
      {/* Phones and tablets: photo banner above the form, so the face stays visible */}
      <div aria-hidden className="h-56 shrink-0 bg-cover bg-[position:50%_12%] [background-image:url(/login-hero-mobile.webp)] sm:h-80 sm:[background-image:url(/login-hero.webp)] sm:bg-[position:52%_15%] lg:hidden" />
      <div className="relative flex flex-1 justify-center lg:items-center lg:px-4 lg:py-28">
        <div className="absolute left-9 top-9 hidden lg:block"><Logo /></div>
        <div className="relative -mt-8 w-full rounded-t-3xl bg-card px-5 pb-10 pt-10 sm:px-[calc((100%-28rem)/2)] lg:static lg:mt-0 lg:max-w-md lg:rounded-none lg:p-0">
          <Suspense fallback={<div className="text-center text-xs text-ink-muted">Checking workspace status...</div>}>
            <LoginContent />
          </Suspense>
        </div>
      </div>
      <BrandPanel />
    </main>
  );
}
