// Server only (not a Server Action, so browsers cannot call it)
import { SITE } from '@/lib/site';

export async function notifyNewRegistration(info: { company: string; name: string; email: string }) {
  if (!process.env.RESEND_API_KEY) return;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.MAIL_FROM ?? 'PHPayroll <onboarding@resend.dev>',
        to: SITE.contactEmail,
        subject: 'New PHPayroll registration',
        text: `Company: ${info.company}\nName: ${info.name}\nEmail: ${info.email}`,
      }),
    });
    if (!res.ok) console.error('Notification failed:', res.status, await res.text());
  } catch (err) {
    console.error('Notification failed:', err); // never block sign-up because of email
  }
}
