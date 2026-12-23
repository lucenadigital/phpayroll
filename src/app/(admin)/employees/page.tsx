import { eq } from 'drizzle-orm';
import { db, employees, employeeDeductions } from '@/modules/payroll/db';
import { getOrCreateDefaultOrg } from '@/modules/payroll/db/bootstrap';
import { SmoothCollapse } from '@/components/ui/SmoothCollapse';
import { AddEmployeeForm, AddDeductionForm } from '@/components/employees/EmployeeForms';

export default async function EmployeesPage() {
  const org = await getOrCreateDefaultOrg();

  const roster = await db
    .select()
    .from(employees)
    .where(eq(employees.organizationId, org.id));

  const deductions = await db
    .select()
    .from(employeeDeductions)
    .where(eq(employeeDeductions.isActive, true));

  return (
    <main className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Employees & Staff</h1>
        <p className="text-sm text-ink-muted">
          Manage employee roster, statutory IDs, and custom cash advances or installment deductions
        </p>
      </header>

      <section className="rounded-xl border border-line bg-card p-4 shadow-xs">
        <h2 className="mb-3 text-sm font-semibold">Register Employee / Staff</h2>
        <AddEmployeeForm />
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Active Roster ({roster.length})</h2>
        {roster.map((emp) => {
          const empDeds = deductions.filter((d) => d.employeeId === emp.id);

          return (
            <SmoothCollapse
              key={emp.id}
              title={`${emp.lastName}, ${emp.firstName} (${emp.employeeCode})`}
              subtitle={`SSS: ${emp.sssNo || '—'} • PhilHealth: ${emp.philhealthNo || '—'} • Pag-IBIG: ${emp.pagibigNo || '—'}`}
              badge={
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                  {empDeds.length} active deduction{empDeds.length === 1 ? '' : 's'}
                </span>
              }
            >
              <div className="space-y-2 text-xs">
                {empDeds.length > 0 ? (
                  <div className="divide-y divide-line rounded-lg border border-line">
                    {empDeds.map((d) => (
                      <div key={d.id} className="flex items-center justify-between px-3 py-2">
                        <span>
                          <strong>{d.label}</strong> ({d.deductionType === 'ONE_TIME' ? 'One-Time' : 'Installment'})
                        </span>
                        <span>
                          ₱{d.amountPerCutoff}/cutoff • Bal: <strong>₱{d.remainingBalance}</strong>
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-ink-muted">No active Vale or installment deductions.</p>
                )}

                <AddDeductionForm employeeId={emp.id} />
              </div>
            </SmoothCollapse>
          );
        })}
      </section>
    </main>
  );
}
