import { Suspense } from 'react';
import { connection } from 'next/server';
import { asc, eq, and } from 'drizzle-orm';
import { db, holidayCalendar, users, employees } from '@/modules/payroll/db';
import { getOrCreateDefaultOrg } from '@/modules/payroll/db/bootstrap';
import { hasClientBilling } from '@/modules/payroll/db/features';
import { requireRole } from '@/modules/payroll/auth/session';
import { OrgSettingsForm, AddHolidayForm } from '@/components/settings/SettingsForms';
import { HolidayListTabs } from '@/components/settings/HolidayListTabs';
import { Building2, CalendarDays, Database, UserX, Users } from 'lucide-react';
import { SideTabs } from '@/components/ui/SideTabs';
import { DeleteAccountCard } from '@/components/account/DeleteAccount';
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
    <main className="w-full space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Global Payroll & Holiday Settings</h1>
        <p className="text-sm text-ink-muted">
          Configure shift rules, Philippine holidays, and staff access accounts
        </p>
      </header>

      <SideTabs
        tabs={[
          {
            id: 'organization',
            label: 'Organization',
            icon: <Building2 className="h-4 w-4" />,
            content: (
              <section className="rounded-xl border border-line bg-card p-4 shadow-xs">
                <h2 className="mb-3 text-sm font-semibold">Organization & Shift Multipliers</h2>
                <OrgSettingsForm showBilling={hasClientBilling(org)} org={org} />
              </section>
            ),
          },
          {
            id: 'holidays',
            label: 'Holidays',
            icon: <CalendarDays className="h-4 w-4" />,
            content: (
              <section className="space-y-3 rounded-xl border border-line bg-card p-4 shadow-xs">
                <h2 className="text-sm font-semibold">Holiday Calendar ({holidays.length})</h2>
                <AddHolidayForm />
                <HolidayListTabs holidays={holidays} />
              </section>
            ),
          },
          {
            id: 'accounts',
            label: 'Staff accounts',
            icon: <Users className="h-4 w-4" />,
            content: <UserManager users={userItems} unlinkedEmployees={unlinkedEmployees} />,
          },
          ...(org.isTrial
            ? [{
                id: 'sample-data',
                label: 'Sample data',
                icon: <Database className="h-4 w-4" />,
                content: <TrialDataCard orgId={admin.organizationId} />,
              }]
            : [{
                id: 'account',
                label: 'Account',
                icon: <UserX className="h-4 w-4" />,
                content: (
                  <DeleteAccountCard
                    company={org.name}
                    deleteOn={org.deleteAfter?.toLocaleDateString('en-PH', { dateStyle: 'long', timeZone: 'Asia/Manila' }) ?? null}
                  />
                ),
              }]),
        ]}
      />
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
