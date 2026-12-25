// src/app/demo/page.tsx
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Shield, Store, Loader2 } from 'lucide-react';
import { initGuestSandbox } from '@/modules/offline/sandbox';
import type { BusinessType } from '@/components/auth/BusinessTypeRadio';

export default function DemoEntryPage() {
  const router = useRouter();
  const [loadingType, setLoadingType] = useState<BusinessType | null>(null);

  async function handleQuickLaunch(type: BusinessType) {
    setLoadingType(type);
    try {
      await initGuestSandbox(type);
      document.cookie = 'phpayroll_sandbox=1; path=/; max-age=604800; SameSite=Lax';
      router.push('/sandbox');
      router.refresh();
    } catch (err) {
      console.error('Sandbox init failed:', err);
      setLoadingType(null);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-900 text-white">
            <Shield className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">Welcome to PHPayroll</h1>
          <p className="mt-1 text-sm text-slate-600">
            Choose your setup to try the live offline payroll sandbox — no sign-up required.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => handleQuickLaunch('AGENCY')}
            disabled={loadingType !== null}
            className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 bg-white p-5 text-center transition hover:border-blue-900 hover:bg-blue-50/40 disabled:opacity-60"
          >
            {loadingType === 'AGENCY' ? (
              <Loader2 className="h-6 w-6 animate-spin text-blue-900" />
            ) : (
              <Shield className="h-6 w-6 text-blue-900" />
            )}
            <span className="text-sm font-semibold text-slate-900">
              Security / Manpower Agency
            </span>
            <span className="text-xs text-slate-500">
              12-hr shifts, client sites, rate cards &amp; SOA billing
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleQuickLaunch('BUSINESS')}
            disabled={loadingType !== null}
            className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 bg-white p-5 text-center transition hover:border-blue-900 hover:bg-blue-50/40 disabled:opacity-60"
          >
            {loadingType === 'BUSINESS' ? (
              <Loader2 className="h-6 w-6 animate-spin text-blue-900" />
            ) : (
              <Store className="h-6 w-6 text-blue-900" />
            )}
            <span className="text-sm font-semibold text-slate-900">
              Store or Company
            </span>
            <span className="text-xs text-slate-500">
              In-house staff, 8-hr shifts, leaves &amp; DOLE payslips
            </span>
          </button>
        </div>

        <p className="mt-6 border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
          Have an account?{' '}
          <Link
            href="/login"
            className="font-semibold text-blue-900 underline hover:text-blue-700"
          >
            Login here
          </Link>
        </p>
      </div>
    </main>
  );
}
