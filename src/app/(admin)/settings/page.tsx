import { Suspense } from 'react';
import { connection } from 'next/server';
import { asc, eq, and } from 'drizzle-orm';
import { db, holidayCalendar, users, employees } from '@/modules/payroll/db';
import { getOrCreateDefaultOrg } from '@/modules/payroll/db/bootstrap';
import { hasClientBilling } from '@/modules/payroll/db/features';
import { requireRole } from '@/modules/payroll/auth/session';
import { OrgSettingsForm, AddHolidayForm } from '@/components/settings/SettingsForms';
import { HolidayListTabs } from '@/components/settings/HolidayListTabs';
import { TrialDataCard } from '@/components/demo/TrialDataCard';
import { UserManager } from '@/components/settings/UserManager';

async function SettingsContent() {
  await connection();
  const admin = await requireRole(['ADMIN']);
  const org = await getOrCreateDefaultOrg();

  const [holidays, workspaceUsers, orgEmployees] = await Promise.all([
    db
      .select()
      .from(holidayCalendar)
      .where(eq(holidayCalendar.organizationId, org.id))
      .orderBy(asc(holidayCalendar.holidayDate)),
    db
      .select()
      .from(users)
      .where(eq(users.organizationId, admin.organizationId))
      .orderBy(asc(users.createdAt)),
    db
      .select()
      .from(employees)
      .where(and(eq(employees.organizationId, org.id), eq(employees.isActive, true)))
      .orderBy(asc(employees.lastName)),
  ]);

  const linkedByUserId = new Map(
    orgEmployees
      .filter((e) => e.userId)
      .map((e) => [e.userId!, { id: e.id, label: `${e.employeeCode} · ${e.firstName} ${e.lastName}` }])
  );

  const userItems = workspaceUsers.map((u) => ({
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    role: u.role,
    isActive: u.isActive,
    linkedEmployeeId: linkedByUserId.get(u.id)?.id ?? null,
    linkedEmployeeName: linkedByUserId.get(u.id)?.label ?? null,
  }));

  const unlinkedEmployees = orgEmployees
    .filter((e) => !e.userId)
    .map((e) => ({
      id: e.id,
      employeeCode: e.employeeCode,
      fullName: `${e.firstName} ${e.lastName}`,
    }));

  return (
    <main className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Global Payroll & Holiday Settings</h1>
        <p className="text-sm text-ink-muted">
          Configure shift rules, Philippine holidays, and staff access accounts
        </p>
      </header>

      <UserManager users={userItems} unlinkedEmployees={unlinkedEmployees} />

      <section className="rounded-xl border border-line bg-card p-4 shadow-xs">
        <h2 className="mb-3 text-sm font-semibold">1. Organization & Shift Multipliers</h2>
        <OrgSettingsForm showBilling={hasClientBilling(org)} org={org} />
      </section>

      <section className="space-y-3 rounded-xl border border-line bg-card p-4 shadow-xs">
        <h2 className="text-sm font-semibold">2. Holiday Calendar ({holidays.length})</h2>
        <AddHolidayForm />
        <HolidayListTabs holidays={holidays} />
      </section>
      <TrialDataCard orgId={admin.organizationId} />
    </main>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-ink-muted">Loading settings...</div>}>
      <SettingsContent />
    </Suspense>
  );
}
