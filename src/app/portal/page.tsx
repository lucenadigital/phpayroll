import { Suspense } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { Shield, FileText, UserCheck } from 'lucide-react';
import { db, employees, organizations, payrollRuns, payslips } from '@/modules/payroll/db';
import { requireRole } from '@/modules/payroll/auth/session';
import { LogoutButton } from '@/components/auth/LogoutButton';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { PaySlipPrint, PaySlipViewData } from '@/components/ui/PaySlipPrint';
import type { AllowanceResult, ShiftPayResult } from '@/modules/payroll/engine/types';

async function PortalContent({ searchParams }: { searchParams: Promise<{ runId?: string }> }) {
  await connection();
  const [user, params] = await Promise.all([
    requireRole(['EMPLOYEE', 'ADMIN', 'ACCOUNTANT', 'TIMEKEEPER']),
    searchParams,
  ]);

  const [[org], [employee]] = await Promise.all([
    db.select().from(organizations).where(eq(organizations.id, user.organizationId)).limit(1),
    db.select().from(employees).where(eq(employees.userId, user.id)).limit(1),
  ]);

  const slips = employee
    ? await db
        .select({ slip: payslips, run: payrollRuns })
        .from(payslips)
        .innerJoin(payrollRuns, eq(payslips.payrollRunId, payrollRuns.id))
        .where(eq(payslips.employeeId, employee.id))
        .orderBy(desc(payrollRuns.payDate))
    : [];

  const selected = slips.find((s) => s.run.id === params.runId) ?? slips[0];

  const paySlipData: PaySlipViewData | null =
    selected && employee
      ? {
          agencyName: org?.name ?? 'PHPayroll Organization',
          agencyAddress: org?.address ?? '',
          cutoffLabel: `${selected.run.cutoffStart} to ${selected.run.cutoffEnd}`,
          payDateLabel: selected.run.payDate,
          employeeCode: employee.employeeCode,
          employeeName: `${employee.firstName} ${employee.lastName}`,
          sssNo: employee.sssNo ?? undefined,
          philhealthNo: employee.philhealthNo ?? undefined,
          pagibigNo: employee.pagibigNo ?? undefined,
          shifts: (selected.slip.siteBreakdownJson as ShiftPayResult[]) ?? [],
          allowances: (selected.slip.allowanceBreakdownJson as AllowanceResult[]) ?? [],
          totalAllowances: selected.slip.totalAllowances,
          grossPay: selected.slip.grossPay,
          sssEe: selected.slip.sssEe,
          philhealthEe: selected.slip.philhealthEe,
          pagibigEe: selected.slip.pagibigEe,
          withholdingTax: selected.slip.withholdingTax,
          customDeductions: selected.slip.customDeductions,
          netPay: selected.slip.netPay,
          integrityHash: selected.slip.integrityHash,
        }
      : null;

  return (
    <div className="min-h-screen bg-surface text-ink">
      <header className="sticky top-0 z-40 border-b border-line bg-card/90 backdrop-blur-xs">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-2 font-bold tracking-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-accent-ink">
              <Shield className="h-4 w-4" />
            </span>
            <span>PHPayroll Portal</span>
          </div>

          <div className="flex items-center gap-2">
            {user.role !== 'EMPLOYEE' && (
              <Link
                href="/payroll"
                className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:border-accent"
              >
                Back to Admin
              </Link>
            )}
            <ThemeToggle brandAccent={org?.brandTheme ?? 'navy'} />
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-card p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent/10 text-accent">
              <UserCheck className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-base font-bold text-ink">{user.fullName}</h1>
              <p className="text-xs text-ink-muted">
                {employee ? `Employee ID: ${employee.employeeCode}` : 'Account not yet linked to an employee roster profile'}
              </p>
            </div>
          </div>

          {slips.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {slips.map(({ run }) => (
                <Link
                  key={run.id}
                  href={`/portal?runId=${run.id}`}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                    selected?.run.id === run.id
                      ? 'bg-accent text-accent-ink'
                      : 'border border-line bg-surface text-ink-muted hover:text-ink'
                  }`}
                >
                  Pay Date: {run.payDate}
                </Link>
              ))}
            </div>
          )}
        </div>

        {paySlipData ? (
          <PaySlipPrint data={paySlipData} />
        ) : (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-card p-10 text-center">
            <FileText className="mb-2 h-8 w-8 text-ink-muted" />
            <p className="text-sm font-medium text-ink">No Finalized Pay Slips Available</p>
            <p className="mt-1 max-w-md text-xs text-ink-muted">
              {employee
                ? 'Your finalized pay slips will appear here automatically once Payroll locks a cutoff run.'
                : 'Ask your Administrator to link your login account to your Employee roster record in Settings.'}
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

export default function PortalPage({ searchParams }: { searchParams: Promise<{ runId?: string }> }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-surface p-6 text-xs text-ink-muted">Loading portal...</div>}>
      <PortalContent searchParams={searchParams} />
    </Suspense>
  );
}
