/** Date-only helpers. All business dates (visit/departure) are interpreted in Philippine time. */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Tours start at 06:00 Asia/Manila on the visit date; cancellation cutoffs count back from it. */
export const TOUR_START_HOUR_MANILA = 6;

/** True for a real calendar date written as YYYY-MM-DD (rejects 2026-02-31). */
export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Today's date in Asia/Manila as YYYY-MM-DD. */
export function todayInManila(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date());
}

/** YYYY-MM-DD -> Date at UTC midnight (the value Prisma stores/reads for @db.Date columns). */
export function toDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

/** Date from a @db.Date column -> YYYY-MM-DD. */
export function formatDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** The instant a tour starts on the given YYYY-MM-DD (06:00 Philippine time). */
export function tourStartInstant(value: string): Date {
  const hour = String(TOUR_START_HOUR_MANILA).padStart(2, '0');
  return new Date(`${value}T${hour}:00:00+08:00`);
}
