'use client';

import { useState, useTransition } from 'react';
import { Building2, Eye, EyeOff, Lock, Mail, User, AlertCircle, Loader2 } from 'lucide-react';
import { loginAction, setupFirstAdminAction, registerNewCompanyAction } from '@/modules/payroll/actions/auth';

export function LoginForm({ isFirstSetup }: { isFirstSetup: boolean }) {
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const isRegistering = !isFirstSetup && mode === 'register';
  const showNameField = isFirstSetup || isRegistering;

  function switchMode(nextMode: 'signin' | 'register') {
    setMode(nextMode);
    setError(null);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      try {
        const result = isFirstSetup
          ? await setupFirstAdminAction(formData)
          : mode === 'register'
            ? await registerNewCompanyAction(formData)
            : await loginAction(formData);
        if (result?.error) setError(result.error);
      } catch (err) {
        // Next.js redirect() throws a special NEXT_REDIRECT error that must propagate
        if (err instanceof Error && err.message === 'NEXT_REDIRECT') throw err;
        setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
      }
    });
  }

  return (
    <div className="space-y-5">
      {!isFirstSetup && (
        <div className="grid grid-cols-2 rounded-lg border border-line bg-surface p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => switchMode('signin')}
            className={`rounded-md py-2 transition ${
              mode === 'signin'
                ? 'bg-card text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`rounded-md py-2 transition ${
              mode === 'register'
                ? 'bg-card text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Register New Company
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-400">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {isRegistering && (
          <div>
            <label htmlFor="companyName" className="mb-1 block text-xs font-medium text-ink">
              Company / Agency Name
            </label>
            <div className="relative">
              <Building2 className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
              <input
                id="companyName"
                name="companyName"
                type="text"
                required
                minLength={2}
                placeholder="e.g., Metro Shield Security Agency"
                className="w-full rounded-lg border border-line bg-surface py-2 pl-9 pr-3 text-sm text-ink outline-none focus:border-accent"
              />
            </div>
          </div>
        )}

        {isRegistering && (
          <fieldset className="space-y-1.5 text-xs text-ink">
            <legend className="mb-1 font-medium">Do you deploy your staff to client companies?</legend>
            <label className="flex items-center gap-2">
              <input type="radio" name="businessType" value="AGENCY" required />
              <span>Yes, we are an agency (security, janitorial, manpower)</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" name="businessType" value="BUSINESS" />
              <span>No, we are a store or company with our own staff</span>
            </label>
          </fieldset>
        )}

        {showNameField && (
          <div>
            <label htmlFor="fullName" className="mb-1 block text-xs font-medium text-ink">
              Administrator Full Name
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
              <input
                id="fullName"
                name="fullName"
                type="text"
                required
                minLength={2}
                placeholder="Juan Dela Cruz"
                className="w-full rounded-lg border border-line bg-surface py-2 pl-9 pr-3 text-sm text-ink outline-none focus:border-accent"
              />
            </div>
          </div>
        )}

        <div>
          <label htmlFor="email" className="mb-1 block text-xs font-medium text-ink">
            Email Address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="admin@company.ph"
              className="w-full rounded-lg border border-line bg-surface py-2 pl-9 pr-3 text-sm text-ink outline-none focus:border-accent"
            />
          </div>
        </div>

        <div>
          <label htmlFor="password" className="mb-1 block text-xs font-medium text-ink">
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={showNameField ? 10 : 6}
              autoComplete={showNameField ? 'new-password' : 'current-password'}
              placeholder={showNameField ? 'At least 10 characters' : 'Your password'}
              className="w-full rounded-lg border border-line bg-surface py-2 pl-9 pr-9 text-sm text-ink outline-none focus:border-accent"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-2 text-ink-muted hover:text-ink"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink transition hover:opacity-95 disabled:opacity-60"
        >
          {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          {isFirstSetup
            ? 'Create Admin Account & Enter'
            : isRegistering
              ? 'Create Company Workspace'
              : 'Sign In'}
        </button>
      </form>
    </div>
  );
}
