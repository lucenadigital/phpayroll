import { EmailForm } from '@/components/auth/EmailForms';

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  return <EmailForm kind="verify" token={(await searchParams).token} />;
}
