import type { Metadata } from 'next';
import { InfoPage } from '@/components/site/InfoPage';

export const metadata: Metadata = { title: 'Privacy Policy', description: 'How PHPayroll collects, uses and protects personal data.' };

const SECTIONS: [string, string][] = [
  ['Who is responsible', 'The employer that uses PHPayroll decides what employee data to enter and why. We process it to provide the service. For account and website data, we decide how it is used.'],
  ['What we collect', 'Account names, email addresses and scrambled passwords. Employee names, SSS, PhilHealth, Pag-IBIG and tax numbers, attendance, leave, pay and deductions.'],
  ['Devices', 'Time clock devices store staff names, scrambled PINs and time records in the browser. Location and photos captured at clock-in may be sent when syncing, but are not saved in our database.'],
  ['Cookies and security checks', 'We use cookies to keep you signed in and to identify paired devices. Cloudflare Turnstile checks that visitors are human. For trials we keep a scrambled form of your network address to limit abuse.'],
  ['Why we use it', 'To run attendance and payroll, secure accounts, send account emails and prevent abuse. We do not sell personal data.'],
  ['Service providers', 'Netlify hosts the service, Cloudflare provides domain and security services, Neon stores the database, and Resend sends email. They may process data outside the Philippines.'],
  ['How long we keep it', 'Trial workspaces expire after 7 days and are then deleted. Registered account data is kept while the account is open, unless the law requires longer. You may ask us to delete it.'],
  ['Your rights', 'Under the Data Privacy Act of 2012 you may ask to be informed, to access, correct, block or erase your data, to object, and to receive a copy. You may also complain to the National Privacy Commission. Employees should first contact their employer.'],
];

export default function Page() {
  return <InfoPage title="Privacy Policy" updated="December 2026" sections={SECTIONS} />;
}