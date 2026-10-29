/**
 * Africa/Accra timezone date/time utilities.
 * Ghana observes GMT (UTC+0) year-round with no daylight saving shifts.
 */

export const GHANA_TIMEZONE = 'Africa/Accra';

export function nowISO(): string {
  return new Date().toISOString();
}

export function todayAccraDate(refDate: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: GHANA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(refDate); // YYYY-MM-DD
}

export function formatAccraDate(isoOrDate: string): string {
  if (!isoOrDate) return 'Unknown date';
  const parsed = isoOrDate.length === 10 ? new Date(`${isoOrDate}T00:00:00Z`) : new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) return isoOrDate;
  return new Intl.DateTimeFormat('en-GH', {
    timeZone: GHANA_TIMEZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function formatAccraDateTime(iso: string): string {
  if (!iso) return 'Unknown time';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return new Intl.DateTimeFormat('en-GH', {
    timeZone: GHANA_TIMEZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(parsed);
}

export function isOverdueByAccraDate(dueDateYYYYMMDD: string, referenceDateYYYYMMDD = todayAccraDate()): boolean {
  if (!dueDateYYYYMMDD || !/^\d{4}-\d{2}-\d{2}$/.test(dueDateYYYYMMDD)) {
    return false;
  }
  return dueDateYYYYMMDD < referenceDateYYYYMMDD;
}

export function daysOverdue(dueDateYYYYMMDD: string, referenceDateYYYYMMDD = todayAccraDate()): number {
  if (!isOverdueByAccraDate(dueDateYYYYMMDD, referenceDateYYYYMMDD)) return 0;
  const dueMs = Date.parse(`${dueDateYYYYMMDD}T00:00:00Z`);
  const refMs = Date.parse(`${referenceDateYYYYMMDD}T00:00:00Z`);
  return Math.max(0, Math.round((refMs - dueMs) / 86_400_000));
}

export function minutesElapsed(isoTimestamp: string, refNowMs: number = Date.now()): number {
  const ts = Date.parse(isoTimestamp);
  if (Number.isNaN(ts)) return Number.POSITIVE_INFINITY;
  return Math.max(0, Math.floor((refNowMs - ts) / 60_000));
}

export function currentMonthKeyAccra(refDate: Date = new Date()): string {
  return todayAccraDate(refDate).slice(0, 7); // YYYY-MM
}
