// Delivery dates are calendar days (a Postgres DATE, read back as UTC midnight). Everything here
// works on "YYYY-MM-DD" strings so no time zone can shift a day.

/** "YYYY-MM-DD" of a DATE column value. */
export function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** A "YYYY-MM-DD" day as the Date Prisma stores in a DATE column (UTC midnight). */
export function dayToDate(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

/** Today in India, "YYYY-MM-DD". */
export function todayInIndia(): string {
  return new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Wed, 24 Dec 2026". */
export function prettyDay(iso: string): string {
  const d = dayToDate(iso);
  return `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** "1 January 2027". */
export function longDay(iso: string): string {
  return dayToDate(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** The `count` days after `iso` (the later days a customer may move their delivery to). */
export function laterDays(iso: string, count = 5): string[] {
  const start = dayToDate(iso).getTime();
  return Array.from({ length: count }, (_, i) => isoDay(new Date(start + (i + 1) * 86_400_000)));
}
