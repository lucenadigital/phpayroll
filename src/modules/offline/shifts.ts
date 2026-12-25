// Shared shift rules. No 'use client': the sync action uses these too.
export interface ShiftTemplate { id: string; label: string; startHour: number; hours: number; breakMinutes: number }

export const GUARD_SHIFTS: ShiftTemplate[] = [
  { id: 'GUARD_DAY', label: 'Day Duty 7:00 AM - 7:00 PM', startHour: 7, hours: 12, breakMinutes: 0 },
  { id: 'GUARD_NIGHT', label: 'Night Duty 7:00 PM - 7:00 AM', startHour: 19, hours: 12, breakMinutes: 0 },
];

/** The occurrence of the shift start closest to `now`, so 00:30 belongs to last night's 7 PM. */
export function nearestShiftStart(now: Date, startHour: number): Date {
  const candidates = [-1, 0, 1].map((offset) => {
    const d = new Date(now);
    d.setDate(d.getDate() + offset);
    d.setHours(startHour, 0, 0, 0);
    return d;
  });
  return candidates.sort((a, b) => Math.abs(+a - +now) - Math.abs(+b - +now))[0];
}

export function evaluateLateness(now: Date, shift: ShiftTemplate, graceMins: number) {
  const scheduled = nearestShiftStart(now, shift.startHour);
  const diff = Math.floor((+now - +scheduled) / 60000);
  const late = diff > graceMins;
  const label = late ? `Late by ${diff} min(s)`
    : diff > 0 ? `Within ${graceMins}-min grace`
    : diff === 0 ? 'On time' : `Early by ${-diff} min(s)`;
  return { scheduled, late, minutesLate: late ? diff : 0, label };
}

/** Same rule as admin DTR entry: agencies get up to 12h automatically, stores need approval past regular hours. */
export function overtimeStatus(workedMinutes: number, businessType: 'AGENCY' | 'BUSINESS', regularHours: number) {
  const limit = businessType === 'AGENCY' ? 12 * 60 : regularHours * 60;
  return workedMinutes > limit ? ('PENDING' as const) : ('APPROVED' as const);
}
