import type { Metadata } from 'next';
import { InfoPage } from '@/components/site/InfoPage';

export const metadata: Metadata = { title: 'Terms and Conditions', description: 'The terms for using PHPayroll.' };

const SECTIONS: [string, string][] = [
  ['Using the service', 'By using PHPayroll you agree to these terms. You must be allowed to act for the business whose data you enter.'],
  ['Your account', 'Keep your password, PINs and paired devices secure. Tell us promptly if you suspect misuse.'],
  ['Your data', 'Your business data remains yours. You are responsible for its accuracy and for having the right to collect it, including informing your employees.'],
  ['Check your payroll', 'PHPayroll is a tool that helps with computations. Review every payroll before paying or filing. You remain responsible for complying with labor, tax and contribution rules.'],
  ['Acceptable use', 'Do not break the law, access other workspaces, overload or attack the service, or use automated tools to create accounts.'],
  ['Trials and availability', 'Trials expire after 7 days. The service may change, pause or have errors. Keep your own copies of important records.'],
  ['Liability', 'To the extent the law allows, the service is provided as is, and we are not liable for indirect losses.'],
  ['Changes and law', 'We may update these terms and will change the date above. Philippine law applies.'],
];

export default function Page() {
  return <InfoPage title="Terms and Conditions" updated="December 2026" sections={SECTIONS} />;
}
