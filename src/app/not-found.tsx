import Link from 'next/link';
import { SetupScreen } from '@/components/ui/SetupScreen';

export default function NotFound() {
  return (
    <SetupScreen title="Page not found">
      <p className="text-sm text-ink-muted">The page you are looking for does not exist or has moved.</p>
      <Link href="/" className="block rounded-xl bg-accent py-3 text-sm font-bold text-accent-ink hover:bg-accent-hover">Go to home</Link>
      <Link href="/clock" className="block text-sm underline">Open the time clock</Link>
    </SetupScreen>
  );
}
