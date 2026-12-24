import { ConfirmButton } from '@/components/ui/ConfirmButton';
import { and, eq, inArray } from 'drizzle-orm';
import { db, employees, employeeDeductions, employeeAllowances } from '@/modules/payroll/db';
import { getOrCreateDefaultOrg } from '@/modules/payroll/db/bootstrap';
import { requireRole } from '@/modules/payroll/auth/session';
import { EditEmployeeForm } from '@/components/employees/EditEmployeeForm';
import { removeEmployeeAllowance, removeEmployeeDeduction } from '@/modules/payroll/actions/employees';
import { SmoothCollapse } from '@/components/ui/SmoothCollapse';
import {
  AddEmployeeForm,
  AddAllowanceForm,
  AddDeductionForm,
} from '@/components/employees/EmployeeForms';

export default async function EmployeesPage() {
  await requireRole(['ADMIN', 'ACCOUNTANT']);
  const org = await getOrCreateDefaultOrg();

  const [roster, deductions, allowances] = await Promise.all([
    db.select().from(employees).where(eq(employees.organizationId, org.id)),
    db.select().from(employeeDeductions).where(and(
      eq(employeeDeductions.isActive, true),
      inArray(employeeDeductions.employeeId, db.select({ id: employees.id }).from(employees).where(eq(employees.organizationId, org.id)))
    )),
    db.select().from(employeeAllowances).where(and(
      eq(employeeAllowances.isActive, true),
      inArray(employeeAllowances.employeeId, db.select({ id: employees.id }).from(employees).where(eq(employees.organizationId, org.id)))
    )),
  ]);

  return (
    <main className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Employees &amp; Staff</h1>
        <p className="text-sm text-ink-muted">
          Manage employee roster, statutory IDs, allowances, and custom cash advances or installment deductions
        </p>
      </header>

      <section className="rounded-xl border border-line bg-card p-4 shadow-xs">
        <h2 className="mb-3 text-sm font-semibold">Register Employee / Staff</h2>
        <AddEmployeeForm />
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Employees ({roster.filter((e) => e.isActive).length} active of {roster.length})</h2>
        {roster.map((emp) => {
          const empDeds = deductions.filter((d) => d.employeeId === emp.id);
          const empAlls = allowances.filter((a) => a.employeeId === emp.id);

          return (
            <SmoothCollapse
              key={emp.id}
              title={`${emp.lastName}, ${emp.firstName} (${emp.employeeCode})${emp.isActive ? '' : ' - ' + emp.employmentStatus.replace('_', ' ')}`}
              subtitle={`SSS: ${emp.sssNo || '—'} • PhilHealth: ${emp.philhealthNo || '—'} • Pag-IBIG: ${emp.pagibigNo || '—'}`}
              badge={
                <div className="flex items-center gap-1.5">
                  {empAlls.length > 0 && (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                      {empAlls.length} allowance{empAlls.length === 1 ? '' : 's'}
                    </span>
                  )}
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    {empDeds.length} active deduction{empDeds.length === 1 ? '' : 's'}
                  </span>
                </div>
              }
            >
              <div className="space-y-4 text-xs">
                <EditEmployeeForm emp={emp} />

                {/* Allowances Section */}
                <div className="space-y-2 rounded-lg border border-line bg-surface/40 p-3">
                  <p className="font-semibold text-ink">Allowances (Load, Gas, Field / Variable)</p>
                  {empAlls.length > 0 ? (
                    <div className="divide-y divide-line rounded-lg border border-line bg-card">
                      {empAlls.map((a) => (
                        <div key={a.id} className="flex items-center justify-between px-3 py-2">
                          <span>
                            <strong>{a.label}</strong>{' '}
                            <span className="text-ink-muted">
                              ({a.frequency === 'PER_CUTOFF' ? 'Fixed per Cutoff' : 'Per Shift Worked'})
                            </span>
                          </span>
                          <div className="flex items-center gap-3">
                            <span className="font-semibold text-emerald-700">
                              +₱{a.amount}
                              {a.frequency === 'PER_SHIFT' ? '/shift' : '/cutoff'}
                            </span>
                            <form
                              action={async () => {
                                'use server';
                                await removeEmployeeAllowance(a.id);
                              }}
                            >
                              <ConfirmButton message={`Remove the allowance "${a.label}"?`} confirmLabel="Remove"
                                className="text-[11px] text-rose-600 hover:underline"
                              >
                                Remove
                              </ConfirmButton>
                            </form>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-ink-muted">No active allowances configured.</p>
                  )}

                  <AddAllowanceForm employeeId={emp.id} />
                </div>

                {/* Deductions Section */}
                <div className="space-y-2 rounded-lg border border-line bg-surface/40 p-3">
                  <p className="font-semibold text-ink">Deductions (Vale / Installments)</p>
                  {empDeds.length > 0 ? (
                    <div className="divide-y divide-line rounded-lg border border-line bg-card">
                      {empDeds.map((d) => (
                        <div key={d.id} className="flex items-center justify-between px-3 py-2">
                          <span>
                            <strong>{d.label}</strong> ({d.deductionType === 'ONE_TIME' ? 'One-Time' : 'Installment'})
                          </span>
                          <span>
                            ₱{d.amountPerCutoff}/cutoff • Bal: <strong>₱{d.remainingBalance}</strong>
                            <form
                              className="ml-3 inline"
                              action={async () => {
                                'use server';
                                await removeEmployeeDeduction(d.id);
                              }}
                            >
                              <ConfirmButton
                                message={`Remove "${d.label}"? The balance of ₱${d.remainingBalance} will no longer be collected.`}
                                confirmLabel="Remove"
                                className="text-[11px] text-rose-600 hover:underline"
                              >
                                Remove
                              </ConfirmButton>
                            </form>
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-ink-muted">No active Vale or installment deductions.</p>
                  )}

                  <AddDeductionForm employeeId={emp.id} />
                </div>
              </div>
            </SmoothCollapse>
          );
        })}
      </section>
    </main>
  );
}
