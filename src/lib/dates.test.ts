import { describe, expect, it } from 'vitest'
import * as d from './dates.ts'
import { formatINR, formatProgress, plural } from './format.ts'

describe('calendar validation', () => {
  it.each(['2026-12-13', '2028-02-29', '2026-01-31', '2000-02-29'])('accepts %s', (iso) => {
    expect(d.isValidISODate(iso)).toBe(true)
  })
  it.each([
    '2026-02-30',
    '2026-02-29',
    '2026-04-31',
    '2026-13-01',
    '2026-00-10',
    '2026-01-00',
    '2026-1-5',
    '13/12/2026',
    '2026-12-13T00:00',
    '',
    'abc',
    '0026-01-01',
    '1900-02-29',
    null,
    20261213,
  ])('rejects %s', (iso) => {
    expect(d.isValidISODate(iso)).toBe(false)
  })
  it('throws rather than guessing when arithmetic gets a bad date', () => {
    expect(() => d.addDays('2026-02-30', 1)).toThrow(RangeError)
  })
})

describe('local dates', () => {
  it('reads today from the local clock at both ends of the day', () => {
    expect(d.todayISO(new Date(2026, 11, 13, 0, 0, 1))).toBe('2026-12-13')
    expect(d.todayISO(new Date(2026, 11, 13, 23, 59, 59))).toBe('2026-12-13')
    expect(d.isValidISODate(d.todayISO())).toBe(true)
  })
  it('round-trips through a local Date', () => {
    expect(d.toISO(d.toLocalDate('2026-03-01'))).toBe('2026-03-01')
  })
})

describe('arithmetic', () => {
  it('counts whole days in both directions', () => {
    expect(d.daysBetween('2026-12-13', '2027-01-31')).toBe(49)
    expect(d.daysBetween('2026-12-13', '2026-12-10')).toBe(-3)
    expect(d.daysBetween('2026-12-13', '2026-12-13')).toBe(0)
    expect(d.daysBetween('2028-02-28', '2028-03-01')).toBe(2)
  })
  it('is not skewed by daylight saving', () => {
    expect(d.daysBetween('2026-03-01', '2026-04-01')).toBe(31)
    expect(d.daysBetween('2026-10-01', '2026-11-30')).toBe(60)
  })
  it('adds days across month ends', () => {
    expect(d.addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(d.addDays('2026-03-01', -1)).toBe('2026-02-28')
  })
  it('keeps exactly 7 days in the rolling week', () => {
    const inWeek = [-7, -6, -1, 0, 1].map((n) => d.isWithinLast7Days(d.addDays('2026-12-13', n), '2026-12-13'))
    expect(inWeek).toEqual([false, true, true, true, false])
  })
  it('finds month starts and weekends', () => {
    expect(d.startOfMonth('2026-12-13')).toBe('2026-12-01')
    expect(['2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14'].map(d.isWeekend)).toEqual([
      false,
      true,
      true,
      false,
    ])
  })
})

describe('formatting', () => {
  it('formats dates', () => {
    expect(d.formatDate('2026-12-03')).toBe('3 Dec 2026')
    expect(d.formatShortDate('2026-12-03')).toBe('3 Dec')
    expect(d.formatRelativeDate('2026-12-13', '2026-12-13')).toBe('Today')
    expect(d.formatRelativeDate('2026-12-12', '2026-12-13')).toBe('Yesterday')
    expect(d.formatRelativeDate('2026-12-11', '2026-12-13')).toBe('11 Dec')
    expect(d.formatRelativeDate('2025-12-11', '2026-12-13')).toBe('11 Dec 2025')
  })
  it('uses Indian digit grouping', () => {
    expect(formatINR(123456)).toBe('₹1,23,456')
    expect(formatINR(99.5)).toBe('₹99.50')
    expect(formatINR(-1500)).toBe('-₹1,500')
    expect(formatINR(-0.001)).toBe('₹0')
  })
  it('never rounds progress up to 100%', () => {
    expect(formatProgress(99.9)).toBe('99%')
    expect(formatProgress(100)).toBe('100%')
  })
  it('pluralises', () => {
    expect([plural(1, 'day'), plural(0, 'day')]).toEqual(['1 day', '0 days'])
  })
})
