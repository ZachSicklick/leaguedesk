// Converting "wall clock" times in a named time zone (e.g. Saturday 9:00 AM
// in America/New_York) into the UTC instant to store in the database.
//
// The server runs in UTC, so `new Date(); d.setHours(9)` means 9:00 UTC
// (4:00 AM ET) — that was the demo-schedule bug. These helpers use Intl,
// which knows each zone's DST rules, so no tz library is needed.

export interface CalendarDate {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
}

function zonedParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour") % 24,
    minute: get("minute"),
    second: get("second"),
  };
}

/** The calendar date an instant falls on in the given time zone. */
export function calendarDateInZone(date: Date, timeZone: string): CalendarDate {
  const p = zonedParts(date, timeZone);
  return { year: p.year, month: p.month, day: p.day };
}

/** Adds days to a calendar date (month/year rollover handled). */
export function addDays(date: CalendarDate, days: number): CalendarDate {
  const d = new Date(Date.UTC(date.year, date.month - 1, date.day + days));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

/** Day of week for a calendar date: 0 = Sunday … 6 = Saturday. */
export function weekdayOf(date: CalendarDate): number {
  return new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay();
}

/**
 * The UTC instant for a wall-clock time in a time zone, e.g.
 * zonedWallTimeToUtc({year:2026,month:12,day:19}, 9, 0, "America/New_York")
 * is 2026-12-19T14:00:00Z (9:00 AM EST), and the same call in July returns
 * 13:00Z (9:00 AM EDT). Works by measuring the zone's offset at a first
 * guess, then re-measuring at the corrected instant so DST transitions
 * land on the right side.
 */
export function zonedWallTimeToUtc(
  date: CalendarDate,
  hour: number,
  minute: number,
  timeZone: string
): Date {
  const wanted = Date.UTC(date.year, date.month - 1, date.day, hour, minute);
  let utc = wanted;
  for (let i = 0; i < 3; i++) {
    const p = zonedParts(new Date(utc), timeZone);
    const wallAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    const next = wanted - (wallAsUtc - utc);
    if (next === utc) break;
    utc = next;
  }
  return new Date(utc);
}
