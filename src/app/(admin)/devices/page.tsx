import { and, desc, eq, isNull, isNotNull } from 'drizzle-orm';
import { db, devices, employees, clientSites } from '@/modules/payroll/db';
import { requireRole } from '@/modules/payroll/auth/session';
import { revokeDevice, setEmployeePin } from '@/modules/devices/actions';
import { PairingCodeForm } from '@/components/devices/PairingCodeForm';
import { ConfirmButton } from '@/components/ui/ConfirmButton';

export default async function DevicesPage() {
  const user = await requireRole(['ADMIN']);
  const orgId = user.organizationId;
  const [sites, paired, staff] = await Promise.all([
    db.select().from(clientSites).where(and(eq(clientSites.organizationId, orgId), eq(clientSites.isActive, true))),
    db.select().from(devices).where(and(eq(devices.organizationId, orgId), isNotNull(devices.tokenHash), isNull(devices.revokedAt)))
      .orderBy(desc(devices.createdAt)),
    db.select().from(employees).where(and(eq(employees.organizationId, orgId), eq(employees.isActive, true)))
      .orderBy(employees.employeeCode),
  ]);
  const card = 'space-y-3 rounded-2xl border border-line bg-card p-5';
  const small = 'rounded-lg border border-line bg-surface px-2.5 py-1 text-xs';

  return (
    <div className="space-y-5">
      <section className={card}>
        <h2 className="font-bold">Pair a device</h2>
        <PairingCodeForm sites={sites} />
        {paired.map((d) => (
          <form key={d.id} action={revokeDevice} className="flex items-center justify-between text-sm">
            <span>{d.name} · {sites.find((s) => s.id === d.siteId)?.siteName}</span>
            <input type="hidden" name="deviceId" value={d.id} />
            <ConfirmButton message={`Switch off ${d.name}?`} confirmLabel="Switch off" className={small}>Switch off</ConfirmButton>
          </form>
        ))}
      </section>
      <section className={card}>
        <h2 className="font-bold">Employee PINs</h2>
        {staff.map((e) => (
          <form key={e.id} action={setEmployeePin} className="flex items-center justify-between gap-2 text-sm">
            <span>{e.employeeCode} · {e.firstName} {e.lastName} {e.pinHash ? '✓' : '(no PIN)'}</span>
            <span className="flex gap-2">
              <input type="hidden" name="employeeId" value={e.id} />
              <input name="pin" type="password" inputMode="numeric" pattern="\d{4}" maxLength={4} required
                autoComplete="new-password" placeholder="4 digits" className={`${small} w-24`} />
              <button className={small}>Save PIN</button>
            </span>
          </form>
        ))}
      </section>
    </div>
  );
}
