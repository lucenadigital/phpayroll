import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Try it free', description: 'Try PHPayroll free with sample data. No sign-up needed.' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
