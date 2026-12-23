export interface SplitSegment {
  calendarDate: string; // YYYY-MM-DD in Asia/Manila (UTC+8)
  startMs: number;
  endMs: number;
  hours: number;
  nightDiffHours: number;
}

const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;

function toManilaDateStr(utcMs: number): string {
  return new Date(utcMs + MANILA_OFFSET_MS).toISOString().slice(0, 10);
}

function nextManilaMidnightUtcMs(utcMs: number): number {
  const manilaMs = utcMs + MANILA_OFFSET_MS;
  const startOfDayManila = Math.floor(manilaMs / 86_400_000) * 86_400_000;
  return startOfDayManila + 86_400_000 - MANILA_OFFSET_MS;
}

// Counts overlap with 10:00 PM (22:00) to 6:00 AM (06:00) in Manila time
function calcNightDiffHours(startUtcMs: number, endUtcMs: number): number {
  const stepMs = 15 * 60 * 1000; // 15-minute precision buckets
  let ndMs = 0;

  for (let t = startUtcMs; t < endUtcMs; t += stepMs) {
    const chunkEnd = Math.min(t + stepMs, endUtcMs);
    const manilaHour = new Date(t + MANILA_OFFSET_MS).getUTCHours();
    if (manilaHour >= 22 || manilaHour < 6) {
      ndMs += chunkEnd - t;
    }
  }
  return ndMs / 3_600_000;
}

export function splitShiftAtMidnight(shiftStart: Date, shiftEnd: Date): SplitSegment[] {
  const segments: SplitSegment[] = [];
  let cursor = shiftStart.getTime();
  const end = shiftEnd.getTime();

  while (cursor < end) {
    const midnight = nextManilaMidnightUtcMs(cursor);
    const segEnd = Math.min(end, midnight);
    segments.push({
      calendarDate: toManilaDateStr(cursor),
      startMs: cursor,
      endMs: segEnd,
      hours: (segEnd - cursor) / 3_600_000,
      nightDiffHours: calcNightDiffHours(cursor, segEnd),
    });
    cursor = segEnd;
  }

  return segments;
}
