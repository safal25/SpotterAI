/** Dates are "YYYY-MM-DD" strings in the user's day. The app runs on Indian time. */
export const TIME_ZONE = "Asia/Kolkata";
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

export const today = (now: Date = new Date()): string =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

const toUtc = (d: string) => new Date(`${d}T00:00:00Z`);

export const addDays = (d: string, n: number): string => {
  const x = toUtc(d);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};

/** 0 = Monday ... 6 = Sunday */
export const weekdayOf = (d: string): number => (toUtc(d).getUTCDay() + 6) % 7;

export const isDate = (d: unknown): d is string =>
  typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(toUtc(d).getTime()) && addDays(d, 0) === d;

export const formatDay = (d: string): string =>
  new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(toUtc(d));
