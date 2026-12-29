'use server';

import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db, organizations } from '@/modules/payroll/db';
import { requireRole, verifyPassword } from '@/modules/payroll/auth/session';
import { sendNotice } from '@/modules/notify/send';
import { SITE } from '@/lib/site';

const HOLD_DAYS = 30;

export async function requestAccountDeletion(_prev: string, formData: FormData): Promise<string> {
  const user = await requireRole(['ADMIN']);
  const [org] = await db.select().from(organizations).where(eq(organizations.id, user.organizationId));
  if (!org || org.isTrial) return 'Trial accounts are deleted automatically.';
  if (String(formData.get('company') ?? '').trim() !== org.name.trim()) return 'The company name does not match.';
  if (!verifyPassword(String(formData.get('password') ?? ''), user.passwordHash)) return 'Wrong password.';

  const deleteAfter = new Date(Date.now() + HOLD_DAYS * 86_400_000);
  await db.update(organizations).set({ deleteAfter }).where(eq(organizations.id, org.id));

  const when = deleteAfter.toLocaleDateString('en-PH', { dateStyle: 'long', timeZone: 'Asia/Manila' });
  const text = `The PHPayroll account "${org.name}" is scheduled for deletion on ${when}. An admin can cancel this before then in the app.`;
  await sendNotice(user.email, 'PHPayroll account scheduled for deletion', text);
  await sendNotice(SITE.contactEmail, 'PHPayroll deletion request', `${text}\nRequested by: ${user.email}`);

  revalidatePath('/', 'layout');
  return '';
}

export async function cancelAccountDeletion() {
  const user = await requireRole(['ADMIN']);
  await db.update(organizations).set({ deleteAfter: null }).where(eq(organizations.id, user.organizationId));
  revalidatePath('/', 'layout');
}
