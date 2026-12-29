// Server only. Sends a plain email and never blocks the caller.
export async function sendNotice(to: string, subject: string, text: string) {
  if (!process.env.RESEND_API_KEY) return;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.MAIL_FROM ?? 'PHPayroll <onboarding@resend.dev>', to, subject, text }),
    });
    if (!res.ok) console.error('Email failed:', res.status, await res.text());
  } catch (err) {
    console.error('Email failed:', err);
  }
}
