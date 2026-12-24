import { notFound } from 'next/navigation';
import { requireRole } from '@/modules/payroll/auth/session';

export default async function DevToolsLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV === 'production') notFound();
  await requireRole(['ADMIN']);
  return children;
}
