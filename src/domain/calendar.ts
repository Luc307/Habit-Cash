import { addDays, weekday } from './model';

export function shiftMonth(month: string, offset: number) {
  const date = new Date(`${month.slice(0, 7)}-01T12:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + offset);
  return date.toISOString().slice(0, 10);
}

/** Monday-first weeks, including adjacent dates to keep each row complete. */
export function calendarWeeks(month: string) {
  const first = `${month.slice(0, 7)}-01`;
  const last = new Date(`${first}T12:00:00Z`);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  const start = addDays(first, -(weekday(first) + 6) % 7);
  const count = Math.ceil(((weekday(first) + 6) % 7 + last.getUTCDate()) / 7);
  return Array.from({ length: count }, (_, week) => Array.from({ length: 7 }, (_, day) => addDays(start, week * 7 + day)));
}
