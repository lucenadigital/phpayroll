'use server';

import crypto from 'node:crypto';
import { and, count, eq, lt } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db, organizations, users, holidayCalendar, clientCompanies, clientSites, siteRateCards, employees, employeeDeductions, dtrEntries, payrollRuns } from '@/modules/payroll/db';
import { createSession, getCurrentUser, requireRole } from '@/modules/payroll/auth/session';
import seed from '@/data/demo-seed.json';
import { PH_HOLIDAYS_2026_2027 } from '@/data/ph-holidays';
import { isHuman, visitorHash } from '@/modules/security/bot-check';
import { purgeDueAccounts } from '@/modules/account/purge';
import { readWorkspace, removeSamples } from './sample-plan';

const TRIAL_MS = 7 * 86400_000;
const MAX_TRIALS = 200;
// Kept generous: many phones on one mobile network can share an address
const MAX_PER_VISITOR = 5;

// Order matters: some links block deletion until their children are gone
async function deleteWorkspace(orgId: string) {
  await db.delete(dtrEntries).where(eq(dtrEntries.organizationId, orgId));
  await db.delete(payrollRuns).where(eq(payrollRuns.organizationId, orgId));
  await db.delete(clientSites).where(eq(clientSites.organizationId, orgId));
  await db.delete(organizations).where(and(eq(organizations.id, orgId), eq(organizations.isTrial, true)));
}

export async function startTrial(formData: FormData) {
  const type = formData.get('type') === 'BUSINESS' ? 'BUSINESS' as const : 'AGENCY' as const;
  // Check everything before deleting anything
  if (!(await isHuman(formData))) redirect('/demo?error=bot');
  const current = await getCurrentUser();
  const [mine] = current ? await db.select().from(organizations).where(eq(organizations.id, current.organizationId)) : [];
  if (current && !mine?.isTrial) redirect('/payroll'); // never replace a real login

  const expired = await db.select({ id: organizations.id }).from(organizations)
    .where(and(eq(organizations.isTrial, true), lt(organizations.trialExpiresAt, new Date()))).limit(20);
  for (const o of expired) await deleteWorkspace(o.id);
  await purgeDueAccounts();
  const [{ total }] = await db.select({ total: count() }).from(organizations).where(eq(organizations.isTrial, true));
  if (!mine && total >= MAX_TRIALS) redirect('/demo?error=full');
  const trialVisitor = await visitorHash();
  const [{ used }] = await db.select({ used: count() }).from(organizations)
    .where(and(eq(organizations.isTrial, true), eq(organizations.trialVisitor, trialVisitor)));
  if (!mine && used >= MAX_PER_VISITOR) redirect('/demo?error=limit');
  if (mine) await deleteWorkspace(mine.id);

  const store = type === 'BUSINESS';
  const [org] = await db.insert(organizations).values({
    name: store ? 'My Trial Store' : 'My Trial Agency',
    businessType: type,
    defaultShiftHours: store ? '8.00' : '12.00',
    gracePeriodMins: store ? 10 : 0,
    isTrial: true,
    trialVisitor,
    trialExpiresAt: new Date(Date.now() + TRIAL_MS),
  }).returning();
  const organizationId = org.id;

  await db.insert(holidayCalendar).values(PH_HOLIDAYS_2026_2027.map((h) => ({
    organizationId, holidayDate: h.holidayDate, name: h.name, holidayType: h.holidayType,
  }))).onConflictDoNothing();

  const sites = new Map<string, { id: string; rate: string }>();
  for (const c of seed.companies) {
    const [company] = await db.insert(clientCompanies).values({ organizationId, name: c.name, address: c.address }).returning();
    for (const s of c.sites) {
      const [site] = await db.insert(clientSites).values({
        organizationId, companyId: company.id, siteName: s.siteName, requiredStaffPerShift: s.requiredStaffPerShift,
      }).returning();
      await db.insert(siteRateCards).values({ siteId: site.id, effectiveDate: s.effectiveDate, dailyRate: s.dailyRate });
      sites.set(s.siteName, { id: site.id, rate: s.dailyRate });
    }
  }

  const dtrIds: string[] = [];
  for (const e of seed.employees) {
    const [emp] = await db.insert(employees).values({
      organizationId, employeeCode: store ? e.employeeCode.replace('SG', 'EMP') : e.employeeCode,
      firstName: e.firstName, lastName: e.lastName, sssNo: e.sssNo, philhealthNo: e.philhealthNo, pagibigNo: e.pagibigNo,
    }).returning();
    for (const d of e.deductions) {
      await db.insert(employeeDeductions).values({
        ...d, employeeId: emp.id, deductionType: d.deductionType as 'ONE_TIME' | 'INSTALLMENT',
      });
    }
    for (const sh of e.shifts) {
      const site = sites.get(sh.siteName);
      if (!site) continue;
      const day = sh.shiftStart.slice(0, 10);
      const [entry] = await db.insert(dtrEntries).values({
        organizationId, employeeId: emp.id, siteId: site.id,
        shiftStart: new Date(store ? `${day}T08:00:00+08:00` : sh.shiftStart),
        shiftEnd: new Date(store ? `${day}T17:00:00+08:00` : sh.shiftEnd),
        breakMinutes: store ? 60 : 0,
        appliedDailyRate: site.rate,
        status: 'APPROVED',
      }).returning({ id: dtrEntries.id });
      dtrIds.push(entry.id);
    }
  }

  const w = await readWorkspace(organizationId);
  await db.update(organizations).set({
    sampleData: {
      companies: Object.fromEntries(w.companies.map((c) => [c.id, w.print.company(c)])),
      sites: Object.fromEntries(w.sites.map((s) => [s.id, w.print.site(s)])),
      employees: Object.fromEntries(w.staff.map((e) => [e.id, w.print.employee(e)])),
      dtrIds,
    },
  }).where(eq(organizations.id, organizationId));

  const [guest] = await db.insert(users).values({
    organizationId, email: `guest-${crypto.randomUUID()}@trial.invalid`, fullName: 'Trial User',
    passwordHash: 'no-password', role: 'ADMIN',
  }).returning();
  await createSession(guest.id);
  redirect('/payroll');
}

export async function clearSampleData(formData: FormData) {
  const user = await requireRole(['ADMIN']);
  if (formData.get('confirm') !== 'CLEAR') return;
  const [org] = await db.select().from(organizations).where(eq(organizations.id, user.organizationId));
  if (!org?.isTrial || !org.sampleData) return;
  await removeSamples(org.id, org.sampleData);
  revalidatePath('/', 'layout');
}
