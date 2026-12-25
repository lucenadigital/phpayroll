// src/modules/offline/kiosk-punch.ts
'use client';

import {
  offlineDb,
  type LocalClientSite,
  type LocalDtrEntry,
  type LocalEmployee,
  type LocalWorkspaceMeta,
} from './db';
import { appendSignedMutation } from './sandbox';
import { checkPin } from '@/modules/devices/pin';

export interface PunchResult {
  ok: boolean;
  message: string;
  punchLog?: { id: string; name: string; action: 'TIME IN' | 'TIME OUT'; time: string };
}

export async function recordKioskPunch(params: {
  action: 'TIME_IN' | 'TIME_OUT';
  pin: string;
  meta: LocalWorkspaceMeta;
  employee: LocalEmployee;
  site: LocalClientSite;
  openShift?: LocalDtrEntry;
  selfieDataUrl: string | null;
}): Promise<PunchResult> {
  const { action, pin, meta, employee, site, openShift, selfieDataUrl } = params;

  if (!(await checkPin(pin, employee))) {
    return { ok: false, message: 'Incorrect 4-digit PIN. Try again.' };
  }

  const now = new Date();
  const iso = now.toISOString();
  const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const name = `${employee.firstName} ${employee.lastName}`;

  if (action === 'TIME_IN') {
    if (openShift) {
      return { ok: false, message: `${employee.firstName} is already clocked in.` };
    }

    const id = crypto.randomUUID();
    const entry: LocalDtrEntry = {
      id,
      organizationId: meta.organizationId,
      employeeId: employee.id,
      siteId: site.id,
      shiftStart: iso,
      shiftEnd: iso,
      isRestDay: employee.restDays.split(',').includes(String(now.getDay())),
      breakMinutes: 0,
      otStatus: 'PENDING',
      appliedDailyRate: site.dailyRate,
      appliedEcolaDaily: site.ecolaDaily,
      status: 'DRAFT',
      source: 'KIOSK_PORTAL',
      selfieDataUrl,
    };

    await offlineDb.dtrEntries.add(entry);
    await appendSignedMutation({
      organizationId: meta.organizationId,
      entityType: 'DTR_ENTRY',
      operation: 'CREATE',
      recordId: id,
      payload: entry as unknown as Record<string, unknown>,
    });

    return {
      ok: true,
      message: `Time In recorded for ${employee.firstName} at ${time}.`,
      punchLog: { id, name, action: 'TIME IN', time },
    };
  }

  if (!openShift) {
    return { ok: false, message: `No active Time In found for ${employee.firstName}.` };
  }

  const totalMins = Math.max(
    1,
    Math.round((now.getTime() - new Date(openShift.shiftStart).getTime()) / 60000)
  );
  const updated: LocalDtrEntry = {
    ...openShift,
    shiftEnd: iso,
    breakMinutes: totalMins >= 300 ? 60 : 0,
    selfieDataUrl: selfieDataUrl ?? openShift.selfieDataUrl ?? null,
  };

  await offlineDb.dtrEntries.put(updated);
  await appendSignedMutation({
    organizationId: meta.organizationId,
    entityType: 'DTR_ENTRY',
    operation: 'UPDATE',
    recordId: updated.id,
    payload: updated as unknown as Record<string, unknown>,
  });

  return {
    ok: true,
    message: `Time Out recorded for ${employee.firstName} (${(totalMins / 60).toFixed(2)} hrs).`,
    punchLog: { id: `${updated.id}-out`, name, action: 'TIME OUT', time },
  };
}
