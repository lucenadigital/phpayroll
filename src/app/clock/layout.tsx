import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Time clock', description: 'Time in and time out for guards and staff.' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
