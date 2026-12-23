import { Suspense } from 'react';
import Link from 'next/link';
import { Shield, Building2, Users, Clock, Banknote, Settings } from 'lucide-react';
import { getOrCreateDefaultOrg } from '@/modules/payroll/db/bootstrap';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

const NAV_ITEMS = [
  { href: '/sites', label: 'Sites & Rates', icon: Building2 },
  { href: '/employees', label: 'Employees', icon: Users },
  { href: '/dtr', label: 'DTR', icon: Clock },
  { href: '/payroll', label: 'Payroll', icon: Banknote },
  { href: '/settings', label: 'Settings', icon: Settings },
];

async function HeaderThemeLoader() {
  const org = await getOrCreateDefaultOrg();
  return <ThemeToggle brandAccent={org.brandTheme} />;
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-surface text-ink">
      <header className="sticky top-0 z-40 border-b border-line bg-card/90 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/payroll" className="flex items-center gap-2 font-bold tracking-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-accent-ink">
              <Shield className="h-4 w-4" />
            </span>
            <span>PHPayroll</span>
          </Link>

          <nav className="flex items-center gap-1 overflow-x-auto">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium text-ink-muted transition hover:bg-surface hover:text-ink"
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </Link>
            ))}
          </nav>

          <Suspense fallback={<div className="h-9 w-9" />}>
            <HeaderThemeLoader />
          </Suspense>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-6">
        <Suspense fallback={<div className="p-6 text-xs text-ink-muted">Loading...</div>}>
          {children}
        </Suspense>
      </div>
    </div>
  );
}
