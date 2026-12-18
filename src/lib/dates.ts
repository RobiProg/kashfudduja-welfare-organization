const DHAKA_TIMEZONE = 'Asia/Dhaka';

export function getDhakaNow(): Date {
  return new Date(new Date().toLocaleString('en-US', { timeZone: DHAKA_TIMEZONE }));
}

export function getDhakaToday(): Date {
  const now = getDhakaNow();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function getDhakaMonthStart(date?: Date): Date {
  const d = date ?? getDhakaToday();
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export function getDhakaMonthEnd(date?: Date): Date {
  const d = date ?? getDhakaToday();
  return new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
}

export function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

export function formatDhakaDate(date: Date): string {
  return date.toLocaleDateString('en-CA', { timeZone: DHAKA_TIMEZONE });
}

export function formatDhakaMonth(date: Date): string {
  return date.toLocaleDateString('en-CA', { timeZone: DHAKA_TIMEZONE, year: 'numeric', month: '2-digit' });
}

export function parseDhakaDate(dateString: string): Date {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function isSameDhakaMonth(date1: Date, date2: Date): boolean {
  const d1 = new Date(date1.toLocaleString('en-US', { timeZone: DHAKA_TIMEZONE }));
  const d2 = new Date(date2.toLocaleString('en-US', { timeZone: DHAKA_TIMEZONE }));
  return d1.getFullYear() === d2.getFullYear() && d1.getMonth() === d2.getMonth();
}

export function getMonthsBetween(start: Date, end: Date): Date[] {
  const months: Date[] = [];
  const current = getDhakaMonthStart(start);
  const endMonth = getDhakaMonthStart(end);
  
  while (current <= endMonth) {
    months.push(new Date(current));
    current.setMonth(current.getMonth() + 1);
  }
  return months;
}