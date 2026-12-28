import { Suspense } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import { Shield, Building2, Users, Clock, Banknote, ReceiptText, Settings, CalendarDays, Smartphone } from 'lucide-react';
import { getOrCreateDefaultOrg } from '@/modules/payroll/db/bootstrap';
import { hasClientBilling } from '@/modules/payroll/db/features';
import { requireRole, AppRole } from '@/modules/payroll/auth/session';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { NavLink } from '@/components/ui/NavLink';
import { VerifyBanner } from '@/components/auth/EmailForms';
import { TrialBanner } from '@/components/demo/TrialBanner';
import { LogoutButton } from '@/components/auth/LogoutButton';

const NAV_ITEMS: { href: string; label: string; icon: typeof Building2; roles: AppRole[] }[] = [
  { href: '/sites', label: 'Sites & Rates', icon: Building2, roles: ['ADMIN', 'ACCOUNTANT'] },
  { href: '/employees', label: 'Employees', icon: Users, roles: ['ADMIN', 'ACCOUNTANT'] },
  { href: '/dtr', label: 'DTR', icon: Clock, roles: ['ADMIN', 'ACCOUNTANT', 'TIMEKEEPER'] },
  { href: '/leave', label: 'Leave', icon: CalendarDays, roles: ['ADMIN', 'ACCOUNTANT'] },
  { href: '/payroll', label: 'Payroll', icon: Banknote, roles: ['ADMIN', 'ACCOUNTANT'] },
  { href: '/billing', label: 'Billing (SOA)', icon: ReceiptText, roles: ['ADMIN', 'ACCOUNTANT'] },
  { href: '/devices', label: 'Devices', icon: Smartphone, roles: ['ADMIN'] },
  { href: '/settings', label: 'Settings', icon: Settings, roles: ['ADMIN'] },
];

async function GuardedAdminShell({ children }: { children: React.ReactNode }) {
  await connection();
  const [user, org] = await Promise.all([
    requireRole(['ADMIN', 'ACCOUNTANT', 'TIMEKEEPER']),
    getOrCreateDefaultOrg(),
  ]);

  const clientBilling = hasClientBilling(org);
  const allowedNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role))
    .filter((item) => clientBilling || item.href !== '/billing')
    .map((item) => (!clientBilling && item.href === '/sites' ? { ...item, label: 'Branches & Rates' } : item));

  return (
    <div className="min-h-screen bg-surface text-ink">
      {org.isTrial && org.trialExpiresAt && <TrialBanner expiresAt={org.trialExpiresAt} />}
      {!org.isTrial && !user.emailVerifiedAt && <VerifyBanner email={user.email} />}
      <header className="sticky top-0 z-40 border-b border-line bg-card/90 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link href={user.role === 'TIMEKEEPER' ? '/dtr' : '/payroll'} className="flex items-center gap-2 font-bold tracking-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-accent-ink">
              <Shield className="h-4 w-4" />
            </span>
            <span>PHPayroll</span>
          </Link>

          <nav className="flex items-center gap-1 overflow-x-auto">
            {allowedNav.map(({ href, label, icon: Icon }) => (
              <NavLink key={href} href={href}>
                <Icon className="h-3.5 w-3.5" />
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <span className="hidden rounded-md bg-surface px-2 py-1 text-[11px] font-medium text-ink-muted md:inline-block">
              {user.fullName} · <strong className="text-ink">{user.role}</strong>
            </span>
            <ThemeToggle brandAccent={org.brandTheme} />
            {!org.isTrial && <LogoutButton />}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-6">{children}</div>
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-surface p-6 text-xs text-ink-muted">Verifying session...</div>}>
      <GuardedAdminShell>{children}</GuardedAdminShell>
    </Suspense>
  );
}

