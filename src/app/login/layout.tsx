import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Log in', description: 'Sign in to PHPayroll or register your company.' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
