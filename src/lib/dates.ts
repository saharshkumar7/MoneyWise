/**
 * Calendar dates are `YYYY-MM-DD` strings in the user's own timezone.
 * `new Date('2026-12-13')` parses as UTC midnight and can land on the wrong
 * local day, so nothing here (or elsewhere) hands an ISO string to `Date`.
 */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MS_PER_DAY = 86_400_000

export interface DateParts {
  year: number
  month: number
  day: number
}

const pad = (n: number, width = 2) => String(n).padStart(width, '0')

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

export function makeISO(year: number, month: number, day: number): string {
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`
}

/** Returns the parts of a real calendar date, or null for anything malformed or impossible. */
export function parseISODate(value: unknown): DateParts | null {
  if (typeof value !== 'string') return null
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  // `new Date(99, …)` means 1999, so years below 1000 cannot be represented safely.
  if (year < 1000 || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null
  return { year, month, day }
}

export function isValidISODate(value: unknown): value is string {
  return parseISODate(value) !== null
}

function partsOf(iso: string): DateParts {
  const parts = parseISODate(iso)
  if (!parts) throw new RangeError(`Invalid calendar date: ${iso}`)
  return parts
}

export function toLocalDate(iso: string): Date {
  const { year, month, day } = partsOf(iso)
  return new Date(year, month - 1, day)
}

export function toISO(date: Date): string {
  return makeISO(date.getFullYear(), date.getMonth() + 1, date.getDate())
}

export function todayISO(now: Date = new Date()): string {
  return toISO(now)
}

/** Whole calendar days from one date to another. Negative when `toDate` is earlier. */
export function daysBetween(fromDate: string, toDate: string): number {
  const a = partsOf(fromDate)
  const b = partsOf(toDate)
  // Counting on a UTC grid keeps 23- and 25-hour daylight-saving days from skewing the result.
  return Math.round((Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / MS_PER_DAY)
}

export function addDays(iso: string, days: number): string {
  const { year, month, day } = partsOf(iso)
  return toISO(new Date(year, month - 1, day + days))
}

/** "This week": today and the 6 days before it. */
export function isWithinLast7Days(dateISO: string, today: string): boolean {
  const age = daysBetween(dateISO, today)
  return age >= 0 && age <= 6
}

export function startOfMonth(iso: string): string {
  const { year, month } = partsOf(iso)
  return makeISO(year, month, 1)
}

/** 0 = Sunday … 6 = Saturday. */
export function weekdayOf(iso: string): number {
  return toLocalDate(iso).getDay()
}

export function isWeekend(iso: string): boolean {
  const weekday = weekdayOf(iso)
  return weekday === 0 || weekday === 6
}

/** `13 Dec 2026` */
export function formatDate(iso: string): string {
  const { year, month, day } = partsOf(iso)
  return `${day} ${MONTHS[month - 1]} ${year}`
}

/** `13 Dec` */
export function formatShortDate(iso: string): string {
  const { month, day } = partsOf(iso)
  return `${day} ${MONTHS[month - 1]}`
}

/** `Today`, `Yesterday`, or the date, with the year only when it is not this year. */
export function formatRelativeDate(iso: string, today: string): string {
  const age = daysBetween(iso, today)
  if (age === 0) return 'Today'
  if (age === 1) return 'Yesterday'
  return iso.slice(0, 4) === today.slice(0, 4) ? formatShortDate(iso) : formatDate(iso)
}
