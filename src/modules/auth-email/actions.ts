'use server';

import { and, eq, gt } from 'drizzle-orm';
import { db, users, sessions, authTokens } from '@/modules/payroll/db';
import { getCurrentUser, hashPassword } from '@/modules/payroll/auth/session';
import { passwordProblem } from '@/modules/payroll/auth/password';
import { sendLink, sha } from './links';

export async function requestPasswordReset(_prev: string, formData: FormData) {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const [user] = await db.select().from(users).where(and(eq(users.email, email), eq(users.isActive, true)));
  if (user) await sendLink(user, 'RESET');
  // Same answer either way, so nobody can find out who has an account
  return 'If that email has an account, a reset link is on its way.';
}

/** Deletes the token as it is read, so each link works once. */
async function useToken(token: string, purpose: 'VERIFY' | 'RESET') {
  const [row] = await db.delete(authTokens).where(and(
    eq(authTokens.tokenHash, sha(token)), eq(authTokens.purpose, purpose), gt(authTokens.expiresAt, new Date()))).returning();
  return row?.userId;
}

const EXPIRED = 'This link has expired or was already used. Request a new one.';

export async function resetPassword(_prev: string, formData: FormData) {
  const password = String(formData.get('password') ?? '');
  const weak = passwordProblem(password);
  if (weak) return weak;
  const userId = await useToken(String(formData.get('token') ?? ''), 'RESET');
  if (!userId) return EXPIRED;
  // Receiving the link also proves the email is theirs
  await db.update(users).set({ passwordHash: hashPassword(password), failedAttempts: 0, lockedUntil: null, emailVerifiedAt: new Date() })
    .where(eq(users.id, userId));
  await db.delete(sessions).where(eq(sessions.userId, userId));
  return 'Password changed. You can now log in.';
}

export async function verifyEmail(_prev: string, formData: FormData) {
  const userId = await useToken(String(formData.get('token') ?? ''), 'VERIFY');
  if (!userId) return EXPIRED;
  await db.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, userId));
  return 'Email verified. Thank you!';
}

export async function resendVerification() {
  const user = await getCurrentUser();
  if (!user || user.emailVerifiedAt) return '';
  await sendLink(user, 'VERIFY');
  return 'Sent. Check your inbox.';
}
