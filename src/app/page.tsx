import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/modules/payroll/auth/session';

export default async function Home() {
  const user = await getCurrentUser();
  if (!user) redirect('/demo');
  redirect(user.role === 'EMPLOYEE' ? '/portal' : '/payroll');
}