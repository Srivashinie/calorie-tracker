/**
 * Calendar-date helpers. Dates are plain "YYYY-MM-DD" strings (no time, no zone),
 * so a day always means the user's local day — never UTC.
 */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isISODate(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_DATE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function partsIn(timezone: string, now: Date) {
  let fmt: Intl.DateTimeFormat;
  try {
    fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
    });
  } catch {
    // Unknown/invalid IANA zone → fall back to UTC rather than crash.
    return partsIn("UTC", now);
  }
  const get = (type: string) => fmt.formatToParts(now).find((p) => p.type === type)!.value;
  return { date: `${get("year")}-${get("month")}-${get("day")}`, hour: Number(get("hour")) };
}

/** Today's date in the given IANA timezone, e.g. todayIn("America/Chicago"). */
export function todayIn(timezone: string, now: Date = new Date()): string {
  return partsIn(timezone, now).date;
}

/** Current hour (0–23) in the given timezone. */
export function hourIn(timezone: string, now: Date = new Date()): number {
  return partsIn(timezone, now).hour;
}

/** Shift a YYYY-MM-DD date by n days (n may be negative). */
export function addDays(isoDate: string, n: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

/** "Today", "Yesterday", "Tomorrow", or e.g. "Mon, Dec 1". */
export function dayLabel(isoDate: string, today: string): string {
  if (isoDate === today) return "Today";
  if (isoDate === addDays(today, -1)) return "Yesterday";
  if (isoDate === addDays(today, 1)) return "Tomorrow";
  const [y, m, d] = isoDate.split("-").map(Number);
  const sameYear = y === Number(today.slice(0, 4));
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}
