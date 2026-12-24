'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, users, employees, organizations, holidayCalendar } from '../db';
import { getOrCreateDefaultOrg } from '../db/bootstrap';
import { createSession, destroySession, hashPassword, verifyPassword, requireRole, AppRole } from '../auth/session';
import { PH_HOLIDAYS_2026_2027 } from '@/data/ph-holidays';

const loginSchema = z.object({
  email: z.string().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const createUserSchema = z.object({
  email: z.string().email(),
  fullName: z.string().min(2),
  password: z.string().min(6),
  role: z.enum(['ADMIN', 'ACCOUNTANT', 'TIMEKEEPER', 'EMPLOYEE']),
  employeeId: z.string().optional(),
});

const registerCompanySchema = z.object({
  companyName: z.string().min(2, 'Company or agency name is required'),
  businessType: z.enum(['AGENCY', 'BUSINESS']),
  fullName: z.string().min(2, 'Administrator full name is required'),
  email: z.string().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export async function loginAction(formData: FormData) {
  const parsed = loginSchema.parse({
    email: String(formData.get('email') || '').trim().toLowerCase(),
    password: String(formData.get('password') || ''),
  });

  const [user] = await db.select().from(users).where(eq(users.email, parsed.email)).limit(1);
  if (!user || !user.isActive || !verifyPassword(parsed.password, user.passwordHash)) {
    throw new Error('Invalid email or password.');
  }

  await createSession(user.id);
  redirect(user.role === 'EMPLOYEE' ? '/portal' : '/payroll');
}

export async function setupFirstAdminAction(formData: FormData) {
  const existingUsers = await db.select().from(users).limit(1);
  if (existingUsers.length > 0) {
    throw new Error('An admin account already exists. Please log in.');
  }

  const org = await getOrCreateDefaultOrg();
  const parsed = createUserSchema.parse({
    email: String(formData.get('email') || '').trim().toLowerCase(),
    fullName: String(formData.get('fullName') || 'Agency Admin'),
    password: String(formData.get('password') || ''),
    role: 'ADMIN',
  });

  const [created] = await db
    .insert(users)
    .values({
      organizationId: org.id,
      email: parsed.email,
      fullName: parsed.fullName,
      passwordHash: hashPassword(parsed.password),
      role: 'ADMIN',
    })
    .returning();

  await createSession(created.id);
  redirect('/payroll');
}

export async function registerNewCompanyAction(formData: FormData) {
  const parsed = registerCompanySchema.parse({
    companyName: String(formData.get('companyName') || '').trim(),
    businessType: String(formData.get('businessType') || ''),
    fullName: String(formData.get('fullName') || '').trim(),
    email: String(formData.get('email') || '').trim().toLowerCase(),
    password: String(formData.get('password') || ''),
  });

  const [existingEmail] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, parsed.email))
    .limit(1);

  if (existingEmail) {
    throw new Error('An account with this email already exists.');
  }

  // 1. Create isolated organization workspace
  const [newOrg] = await db
    .insert(organizations)
    .values({
      name: parsed.companyName,
      businessType: parsed.businessType,
      planTier: 'FREE',
      regularHoursPerDay: '8.00',
      defaultShiftHours: parsed.businessType === 'AGENCY' ? '12.00' : '8.00',
      overtimeMultiplier: '1.2500',
      nightDiffMultiplier: '0.1000',
      gracePeriodMins: 0,
      brandTheme: 'navy',
    })
    .returning();

  // 2. Preload standard PH 2026-2027 holiday calendar for this company
  if (PH_HOLIDAYS_2026_2027.length > 0) {
    await db
      .insert(holidayCalendar)
      .values(
        PH_HOLIDAYS_2026_2027.map((h) => ({
          organizationId: newOrg.id,
          holidayDate: h.holidayDate,
          name: h.name,
          holidayType: h.holidayType,
        }))
      )
      .onConflictDoNothing();
  }

  // 3. Create primary ADMIN user bound to this organization
  const [createdUser] = await db
    .insert(users)
    .values({
      organizationId: newOrg.id,
      email: parsed.email,
      fullName: parsed.fullName,
      passwordHash: hashPassword(parsed.password),
      role: 'ADMIN',
    })
    .returning();

  await createSession(createdUser.id);
  redirect('/payroll');
}

export async function createStaffUserAction(formData: FormData) {
  const admin = await requireRole(['ADMIN']);
  const parsed = createUserSchema.parse({
    email: String(formData.get('email') || '').trim().toLowerCase(),
    fullName: String(formData.get('fullName') || ''),
    password: String(formData.get('password') || ''),
    role: formData.get('role') as AppRole,
    employeeId: String(formData.get('employeeId') || ''),
  });

  const [created] = await db
    .insert(users)
    .values({
      organizationId: admin.organizationId,
      email: parsed.email,
      fullName: parsed.fullName,
      passwordHash: hashPassword(parsed.password),
      role: parsed.role,
    })
    .returning();

  // Optional link to Employee roster record so EMPLOYEE role sees their own Pay Slips
  if (parsed.employeeId) {
    await db
      .update(employees)
      .set({ userId: created.id })
      .where(and(eq(employees.id, parsed.employeeId), eq(employees.organizationId, admin.organizationId)));
  }

  revalidatePath('/settings');
}

export async function logoutAction() {
  await destroySession();
  redirect('/login');
}

const updateUserSchema = z.object({
  userId: z.string().uuid(),
  fullName: z.string().min(2),
  email: z.string().email(),
  role: z.enum(['ADMIN', 'ACCOUNTANT', 'TIMEKEEPER', 'EMPLOYEE']),
  employeeId: z.string().optional(),
});

export async function updateStaffUserAction(formData: FormData) {
  const admin = await requireRole(['ADMIN']);
  const parsed = updateUserSchema.parse({
    userId: String(formData.get('userId') || ''),
    fullName: String(formData.get('fullName') || '').trim(),
    email: String(formData.get('email') || '').trim().toLowerCase(),
    role: formData.get('role') as AppRole,
    employeeId: String(formData.get('employeeId') || ''),
  });

  // 1. Update user profile & role (tenant-scoped)
  await db
    .update(users)
    .set({ fullName: parsed.fullName, email: parsed.email, role: parsed.role })
    .where(and(eq(users.id, parsed.userId), eq(users.organizationId, admin.organizationId)));

  // 2. Clear any previous roster link for this user
  await db
    .update(employees)
    .set({ userId: null })
    .where(and(eq(employees.userId, parsed.userId), eq(employees.organizationId, admin.organizationId)));

  // 3. Apply new roster link if EMPLOYEE role has one selected
  if (parsed.role === 'EMPLOYEE' && parsed.employeeId) {
    await db
      .update(employees)
      .set({ userId: parsed.userId })
      .where(and(eq(employees.id, parsed.employeeId), eq(employees.organizationId, admin.organizationId)));
  }

  revalidatePath('/settings');
}
