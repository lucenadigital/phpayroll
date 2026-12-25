import Link from 'next/link';
import { TrialReminder } from './TrialReminder';

export function TrialBanner({ expiresAt }: { expiresAt: Date }) {
  const days = Math.max(0, Math.ceil((expiresAt.getTime() - Date.now()) / 86400_000));
  return (
    <>
    <TrialReminder />
    <p className="border-b border-line bg-accent-soft px-4 py-2 text-center text-xs font-medium text-ink">
      Trial workspace: {days} day(s) left, then it is deleted. Clearing your browser cookies also loses access.{' '}
      <Link href="/demo/register" className="font-bold underline">Register now</Link>
    </p>
    </>
  );
}
