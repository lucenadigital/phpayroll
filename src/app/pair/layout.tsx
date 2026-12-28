import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Pair a device', description: 'Connect a phone or tablet to your workspace.' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
