import { asc, eq } from 'drizzle-orm';
import { db, holidayCalendar } from '@/modules/payroll/db';
import { getOrCreateDefaultOrg } from '@/modules/payroll/db/bootstrap';
import { OrgSettingsForm, AddHolidayForm } from '@/components/settings/SettingsForms';
import { HolidayListTabs } from '@/components/settings/HolidayListTabs';

export default async function SettingsPage() {
  const org = await getOrCreateDefaultOrg();

  const holidays = await db
    .select()
    .from(holidayCalendar)
    .where(eq(holidayCalendar.organizationId, org.id))
    .orderBy(asc(holidayCalendar.holidayDate));

  return (
    <main className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Global Payroll & Holiday Settings</h1>
        <p className="text-sm text-ink-muted">
          Configure shift rules and Philippine holidays used automatically by the midnight-split engine
        </p>
      </header>

      <section className="rounded-xl border border-line bg-card p-4 shadow-xs">
        <h2 className="mb-3 text-sm font-semibold">1. Organization & Shift Multipliers</h2>
        <OrgSettingsForm org={org} />
      </section>

      <section className="space-y-3 rounded-xl border border-line bg-card p-4 shadow-xs">
        <h2 className="text-sm font-semibold">2. Holiday Calendar ({holidays.length})</h2>
        <AddHolidayForm />
        <HolidayListTabs holidays={holidays} />
      </section>
    </main>
  );
}
