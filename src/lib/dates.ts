const DHAKA_TIMEZONE = 'Asia/Dhaka';

const dhakaDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: DHAKA_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function getDhakaParts(date: Date = new Date()): { year: number; month: number; day: number } {
  const formatted = dhakaDateFormatter.format(date); // YYYY-MM-DD
  const [year, month, day] = formatted.split('-').map(Number);
  return { year, month, day };
}

export function getDhakaNow(): Date {
  const { year, month, day } = getDhakaParts();
  return new Date(Date.UTC(year, month - 1, day));
}

export function getDhakaToday(): Date {
  return getDhakaNow();
}

export function getDhakaYear(date?: Date): number {
  return getDhakaParts(date).year;
}

export function getDhakaMonthStart(date?: Date): Date {
  const { year, month } = getDhakaParts(date);
  return new Date(Date.UTC(year, month - 1, 1));
}

export function getDhakaMonthEnd(date?: Date): Date {
  const { year, month } = getDhakaParts(date);
  // 23:59:59.999 Asia/Dhaka (+06:00) equals 17:59:59.999 UTC on the last day of the month
  return new Date(Date.UTC(year, month, 0, 17, 59, 59, 999));
}

export function addMonths(date: Date, months: number): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, date.getUTCDate()));
}

export function formatDhakaDate(date: Date): string {
  return dhakaDateFormatter.format(date);
}

export function formatDhakaMonth(date: Date): string {
  const { year, month } = getDhakaParts(date);
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function parseDhakaDate(dateString: string): Date {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function parseDhakaMonth(monthString: string): Date {
  const [year, month] = monthString.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, 1));
}

export function isSameDhakaMonth(date1: Date, date2: Date): boolean {
  const p1 = getDhakaParts(date1);
  const p2 = getDhakaParts(date2);
  return p1.year === p2.year && p1.month === p2.month;
}

export function getMonthsBetween(start: Date, end: Date): Date[] {
  const months: Date[] = [];
  let current = getDhakaMonthStart(start);
  const endMonth = getDhakaMonthStart(end);

  while (current.getTime() <= endMonth.getTime()) {
    months.push(new Date(current.getTime()));
    current = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth() + 1, 1));
  }
  return months;
}
