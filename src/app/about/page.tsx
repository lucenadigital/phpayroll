import type { Metadata } from 'next';
import { InfoPage } from '@/components/site/InfoPage';

export const metadata: Metadata = { title: 'About', description: 'What PHPayroll does and who it is for.' };

const SECTIONS: [string, string][] = [
  ['What it does', 'PHPayroll records time in and time out, computes hours and overtime, and prepares payroll and payslips.'],
  ['Who it is for', 'Security agencies that post guards at client sites, and stores and offices with their own staff.'],
  ['Ways to clock in', 'Guards can use a phone at their post. Stores and offices can share one screen at the counter or door.'],
  ['Try it', 'You can try PHPayroll with sample data for 7 days without an email address.'],
];

export default function Page() {
  return <InfoPage title="About" sections={SECTIONS} />;
}
