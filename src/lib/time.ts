// Helpers for working with the school's local time zone. All "dates" in the app
// are YYYY-MM-DD strings in that zone, so a check-in at 23:30 UTC still lands on
// the right school day.

function parts(date: Date, timeZone: string) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const out: Record<string, string> = {};
  for (const p of fmt.formatToParts(date)) out[p.type] = p.value;
  return out;
}

/** The calendar date (YYYY-MM-DD) of `date` in the given time zone. */
export function localDate(timeZone: string, date = new Date()): string {
  const p = parts(date, timeZone);
  return `${p.year}-${p.month}-${p.day}`;
}

/** The wall-clock time (HH:MM, 24h) of `date` in the given time zone. */
export function localTime(timeZone: string, date = new Date()): string {
  const p = parts(date, timeZone);
  return `${p.hour}:${p.minute}`;
}

/** Formats a timestamp as a short time like "8:05 AM" in the time zone. */
export function formatTime(date: Date | null, timeZone: string): string {
  if (!date) return "";
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

/** Formats a YYYY-MM-DD string like "Mon, Oct 27, 2026". */
export function formatDate(day: string, opts?: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    ...opts,
  }).format(new Date(`${day}T00:00:00Z`));
}

/** Adds `days` to a YYYY-MM-DD string. */
export function addDays(day: string, days: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function isValidDate(day: unknown): day is string {
  return (
    typeof day === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    !Number.isNaN(new Date(`${day}T00:00:00Z`).getTime())
  );
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
