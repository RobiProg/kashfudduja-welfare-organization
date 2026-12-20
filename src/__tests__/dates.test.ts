import { describe, it, expect } from 'vitest';
import {
  addMonths,
  formatDhakaDate,
  formatDhakaMonth,
  getDhakaMonthEnd,
  getDhakaMonthStart,
  getMonthsBetween,
  isSameDhakaMonth,
  parseDhakaDate,
  parseDhakaMonth,
} from '@/lib/dates';

describe('Dhaka Dates', () => {
  it('normalizes YYYY-MM-DD and YYYY-MM to UTC midnight', () => {
    const d = parseDhakaDate('2026-03-15');
    expect(d.toISOString()).toBe('2026-03-15T00:00:00.000Z');
    expect(formatDhakaDate(d)).toBe('2026-03-15');

    const m = parseDhakaMonth('2026-03');
    expect(m.toISOString()).toBe('2026-03-01T00:00:00.000Z');
    expect(formatDhakaMonth(m)).toBe('2026-03');
  });

  it('handles UTC vs Dhaka (+06:00) midnight boundary accurately', () => {
    // 2026-01-31 18:30Z is 2026-02-01 00:30 in Asia/Dhaka
    const lateUtc = new Date('2026-01-31T18:30:00.000Z');
    expect(formatDhakaDate(lateUtc)).toBe('2026-02-01');
    expect(formatDhakaMonth(lateUtc)).toBe('2026-02');
    expect(getDhakaMonthStart(lateUtc).toISOString()).toBe('2026-02-01T00:00:00.000Z');

    // 2026-01-31 17:30Z is 2026-01-31 23:30 in Asia/Dhaka
    const earlierUtc = new Date('2026-01-31T17:30:00.000Z');
    expect(formatDhakaDate(earlierUtc)).toBe('2026-01-31');
    expect(formatDhakaMonth(earlierUtc)).toBe('2026-01');
    expect(isSameDhakaMonth(lateUtc, earlierUtc)).toBe(false);
  });

  it('computes month end, addMonths, and getMonthsBetween consistently', () => {
    const start = parseDhakaMonth('2026-01');
    const end = parseDhakaMonth('2026-03');
    const months = getMonthsBetween(start, end);
    expect(months.map(formatDhakaMonth)).toEqual(['2026-01', '2026-02', '2026-03']);

    expect(formatDhakaDate(addMonths(start, 2))).toBe('2026-03-01');
    expect(formatDhakaDate(getDhakaMonthEnd(parseDhakaMonth('2024-02')))).toBe('2024-02-29');
  });
});
