'use server';

import { eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db, organizations, users } from '@/modules/payroll/db';
import { hashPassword, requireRole } from '@/modules/payroll/auth/session';
import { passwordProblem } from '@/modules/payroll/auth/password';
import { sendLink } from '@/modules/auth-email/links';
import { notifyNewRegistration } from '@/modules/notify/new-registration';
import { BOT_MESSAGE, isHuman } from '@/modules/security/bot-check';
import { emptyWorkspace, removeSamples } from './sample-plan';
import { revalidatePath } from 'next/cache';

const schema = z.object({
  companyName: z.string().trim().min(2).max(255),
  fullName: z.string().trim().min(2).max(150),
  email: z.string().trim().toLowerCase().email().max(255),
  password: z.string().max(200),
  data: z.enum(['mine', 'all', 'empty']),
  confirm: z.string().optional(),
});

/** Turns the trial into a real account, so nothing has to be copied. */
export async function registerTrial(_prev: string, formData: FormData): Promise<string> {
  const user = await requireRole(['ADMIN']);
  const [org] = await db.select().from(organizations).where(eq(organizations.id, user.organizationId));
  if (!org?.isTrial) return 'This account is already registered.';

  if (!(await isHuman(formData))) return BOT_MESSAGE;

  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return 'Please check your name, company and email.';
  const { companyName, fullName, email, password, data, confirm } = parsed.data;
  const weak = passwordProblem(password);
  if (weak) return weak;
  if (data === 'empty' && confirm !== 'DELETE') return 'Type DELETE to start empty.';

  const [taken] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (taken) return 'An account with this email already exists.';

  // Save the account first: if a cleanup step fails, nothing is lost
  await db.update(users).set({ email, fullName, passwordHash: hashPassword(password) }).where(eq(users.id, user.id));
  await db.update(organizations).set({ name: companyName, isTrial: false, trialExpiresAt: null, sampleData: null })
    .where(eq(organizations.id, org.id));

  await sendLink({ id: user.id, email }, 'VERIFY');
  await notifyNewRegistration({ company: companyName, name: fullName, email });

  if (data === 'empty') await emptyWorkspace(org.id);
  else if (data === 'mine' && org.sampleData) await removeSamples(org.id, org.sampleData);
  revalidatePath('/', 'layout');
  redirect('/payroll');
}
