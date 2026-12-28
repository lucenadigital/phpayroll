import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';

export function Logo() {
  return (
    <Link href="/" className="inline-flex items-center gap-3 text-left">
      <ShieldCheck className="h-9 w-9 fill-accent text-accent-ink" strokeWidth={1.5} />
      <span className="text-lg font-bold leading-tight text-ink">
        PH<span className="text-accent">Payroll</span>
        <span className="block text-xs font-normal text-ink-muted">Attendance and payroll</span>
      </span>
    </Link>
  );
}
