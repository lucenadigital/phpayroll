// Server only (not a Server Action, so browsers cannot call it)
import crypto from 'node:crypto';
import { and, eq, gt } from 'drizzle-orm';
import { db, authTokens } from '@/modules/payroll/db';

export const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

const KINDS = {
  VERIFY: { path: '/verify-email', minutes: 24 * 60, subject: 'Verify your PHPayroll email' },
  RESET: { path: '/reset-password', minutes: 30, subject: 'Reset your PHPayroll password' },
};

export async function sendLink(user: { id: string; email: string }, purpose: 'VERIFY' | 'RESET') {
  try {
    // One email per 2 minutes, so nobody can flood an inbox
    const [recent] = await db.select({ id: authTokens.id }).from(authTokens).where(and(
      eq(authTokens.userId, user.id), eq(authTokens.purpose, purpose), gt(authTokens.createdAt, new Date(Date.now() - 120_000))));
    if (recent) return;

    const { path, minutes, subject } = KINDS[purpose];
    const token = crypto.randomBytes(32).toString('hex');
    await db.delete(authTokens).where(and(eq(authTokens.userId, user.id), eq(authTokens.purpose, purpose)));
    await db.insert(authTokens).values({ userId: user.id, purpose, tokenHash: sha(token), expiresAt: new Date(Date.now() + minutes * 60_000) });

    // Never build links from the request's Host header
    const link = `${process.env.APP_URL ?? 'http://localhost:3000'}${path}?token=${token}`;
    if (!process.env.RESEND_API_KEY) {
      if (process.env.ALLOW_EMAIL_LOG === '1' || process.env.NODE_ENV !== 'production') console.log(`[email to ${user.email}] ${subject}: ${link}`);
      else console.error('RESEND_API_KEY is not set: email not sent.');
      return;
    }
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.MAIL_FROM ?? 'PHPayroll <onboarding@resend.dev>',
        to: user.email,
        subject,
        text: `${subject}\n\n${link}\n\nIf you did not ask for this, ignore this email.`,
      }),
    });
    if (!res.ok) console.error('Email failed:', res.status, await res.text());
  } catch (err) {
    console.error('Email failed:', err); // never block sign-up because of email
  }
}
