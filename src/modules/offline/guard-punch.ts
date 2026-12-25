// src/modules/offline/guard-punch.ts
'use client';

import {
  offlineDb,
  type LocalClientSite,
  type LocalDtrEntry,
  type LocalEmployee,
  type LocalWorkspaceMeta,
} from './db';
import { appendSignedMutation } from './sandbox';

const BIOMETRIC_CRED_PREFIX = 'phpayroll_guard_bio_';

export interface GpsReading {
  lat: number | null;
  lng: number | null;
  accuracy: number | null;
  status: 'CAPTURED' | 'UNAVAILABLE';
}

export async function captureOfflineGps(timeoutMs = 5000): Promise<GpsReading> {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    return { lat: null, lng: null, accuracy: null, status: 'UNAVAILABLE' };
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracy: Math.round(pos.coords.accuracy),
          status: 'CAPTURED',
        }),
      () => resolve({ lat: null, lng: null, accuracy: null, status: 'UNAVAILABLE' }),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60000 }
    );
  });
}

export function hasRegisteredBiometric(employeeId: string): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.localStorage.getItem(`${BIOMETRIC_CRED_PREFIX}${employeeId}`));
}

export async function registerGuardBiometric(employee: LocalEmployee): Promise<{ ok: boolean; message: string }> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential) {
    return { ok: false, message: 'Biometrics unavailable on this browser. Use 4-digit PIN.' };
  }

  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const userId = new TextEncoder().encode(employee.id);

    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: 'PHPayroll Guard Portal' },
        user: {
          id: userId,
          name: employee.employeeCode,
          displayName: `${employee.firstName} ${employee.lastName}`,
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
        },
        timeout: 30000,
      },
    })) as PublicKeyCredential | null;

    if (!cred) {
      return { ok: false, message: 'Biometric setup cancelled.' };
    }

    window.localStorage.setItem(`${BIOMETRIC_CRED_PREFIX}${employee.id}`, cred.id);
    return { ok: true, message: 'Android Fingerprint / Face Unlock linked to this phone.' };
  } catch {
    return {
      ok: false,
      message: 'Device biometric prompt failed (requires HTTPS or localhost). Use 4-digit PIN.',
    };
  }
}

export async function verifyGuardBiometric(employeeId: string): Promise<{ ok: boolean; message: string }> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential) {
    return { ok: false, message: 'Biometrics unsupported on this device.' };
  }

  const storedId = window.localStorage.getItem(`${BIOMETRIC_CRED_PREFIX}${employeeId}`);
  if (!storedId) {
    return { ok: false, message: 'Biometrics not registered yet on this phone.' };
  }

  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        userVerification: 'required',
        timeout: 30000,
      },
    });

    if (!assertion) {
      return { ok: false, message: 'Biometric verification cancelled.' };
    }
    return { ok: true, message: 'Biometric verified offline.' };
  } catch {
    return { ok: false, message: 'Biometric check failed. Use your 4-digit PIN fallback.' };
  }
}

export function evaluateGracePeriod(now: Date, scheduledStartHour: number, graceMins = 10) {
  const scheduled = new Date(now);
  scheduled.setHours(scheduledStartHour, 0, 0, 0);

  // Handle early check-in before midnight for 18:00 shift or early morning
  const diffMins = Math.round((now.getTime() - scheduled.getTime()) / 60000);

  if (diffMins <= 0) {
    return {
      status: 'EARLY' as const,
      minutesDiff: Math.abs(diffMins),
      label: `Early by ${Math.abs(diffMins)} min(s)`,
    };
  }

  if (diffMins <= graceMins) {
    return {
      status: 'GRACE' as const,
      minutesDiff: graceMins - diffMins,
      label: `Within 10-min Grace (${graceMins - diffMins} min left)`,
    };
  }

  return {
    status: 'LATE' as const,
    minutesDiff: diffMins - graceMins,
    label: `Late (+${diffMins} min past ${String(scheduledStartHour).padStart(2, '0')}:00)`,
  };
}

export async function recordGuardDutyPunch(params: {
  action: 'TIME_IN' | 'TIME_OUT' | 'EXTEND_NO_RELIEVER';
  meta: LocalWorkspaceMeta;
  employee: LocalEmployee;
  site: LocalClientSite;
  openShift?: LocalDtrEntry;
  gps: GpsReading;
  scheduledStartHour: number;
}): Promise<{ ok: boolean; message: string }> {
  const { action, meta, employee, site, openShift, gps, scheduledStartHour } = params;
  const now = new Date();
  const iso = now.toISOString();
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  if (action === 'TIME_IN') {
    if (openShift) {
      return { ok: false, message: 'You already have an active duty shift.' };
    }

    const grace = evaluateGracePeriod(now, scheduledStartHour, 10);
    const id = crypto.randomUUID();
    const entry: LocalDtrEntry = {
      id,
      organizationId: meta.organizationId,
      employeeId: employee.id,
      siteId: site.id,
      shiftStart: iso,
      shiftEnd: iso, // Equal while shift is active
      isRestDay: employee.restDays.split(',').includes(String(now.getDay())),
      breakMinutes: 0,
      otStatus: 'PENDING',
      appliedDailyRate: site.dailyRate,
      appliedEcolaDaily: site.ecolaDaily,
      status: 'DRAFT',
      source: 'GUARD_PORTAL',
      gpsLat: gps.lat,
      gpsLng: gps.lng,
    };

    await offlineDb.dtrEntries.add(entry);
    await appendSignedMutation({
      organizationId: meta.organizationId,
      entityType: 'GUARD_PUNCH',
      operation: 'CREATE',
      recordId: id,
      payload: {
        ...entry,
        graceStatus: grace.status,
        scheduledStartHour,
      },
    });

    const gpsNote = gps.lat !== null ? `GPS (${gps.lat}, ${gps.lng})` : 'Offline (No GPS fix)';
    return {
      ok: true,
      message: `Clocked In at ${timeStr} • ${grace.label} • ${gpsNote}`,
    };
  }

  if (!openShift) {
    return { ok: false, message: 'No active shift found. Clock In first.' };
  }

  const elapsedHours = (now.getTime() - new Date(openShift.shiftStart).getTime()) / 3600000;

  if (action === 'EXTEND_NO_RELIEVER') {
    if (!site.requiresReliever) {
      return { ok: false, message: 'This post does not require a reliever holdover.' };
    }
    if (elapsedHours >= 24) {
      return { ok: false, message: 'Maximum 24-hour continuous duty limit reached.' };
    }

    await appendSignedMutation({
      organizationId: meta.organizationId,
      entityType: 'GUARD_PUNCH',
      operation: 'UPDATE',
      recordId: openShift.id,
      payload: {
        ...openShift,
        noRelieverExtension: true,
        extendedAt: iso,
        elapsedHours: Number(elapsedHours.toFixed(2)),
        otStatus: 'PENDING',
      },
    });

    return {
      ok: true,
      message: `No-Reliever Holdover logged at ${timeStr} (Duty continues up to 24h max).`,
    };
  }

  // TIME_OUT
  const cappedHours = Math.min(24, Math.max(0.02, elapsedHours));
  const updated: LocalDtrEntry = {
    ...openShift,
    shiftEnd: iso,
    breakMinutes: 0, // Security post duty is continuous unless relieved
    gpsLat: gps.lat ?? openShift.gpsLat ?? null,
    gpsLng: gps.lng ?? openShift.gpsLng ?? null,
  };

  await offlineDb.dtrEntries.put(updated);
  await appendSignedMutation({
    organizationId: meta.organizationId,
    entityType: 'GUARD_PUNCH',
    operation: 'UPDATE',
    recordId: updated.id,
    payload: {
      ...updated,
      totalDutyHours: Number(cappedHours.toFixed(2)),
    },
  });

  return {
    ok: true,
    message: `Clocked Out at ${timeStr} • ${cappedHours.toFixed(2)} duty hrs signed to outbox.`,
  };
}
