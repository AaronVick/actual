import { addDays, addMonths, compareDate, daysInMonth } from './dates';
import type { Schedule } from './types';

export type CalendarEvent = {
  id: string;
  date: string;
  name: string;
  amount: number;
  kind: Schedule['kind'];
  scheduleId: string;
};

function nextOccurrence(date: string, cadence: Schedule['cadence']): string {
  if (cadence === 'weekly') return addDays(date, 7);
  if (cadence === 'biweekly') return addDays(date, 14);
  if (cadence === 'yearly') return addMonths(date, 12);
  return addMonths(date, 1);
}

function previousOccurrence(
  date: string,
  cadence: Schedule['cadence'],
): string {
  if (cadence === 'weekly') return addDays(date, -7);
  if (cadence === 'biweekly') return addDays(date, -14);
  if (cadence === 'yearly') return addMonths(date, -12);
  return addMonths(date, -1);
}

export function expandSchedules(
  schedules: Schedule[],
  from: string,
  to: string,
): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  for (const schedule of schedules) {
    let cursor = schedule.nextDate;
    let guard = 0;
    while (compareDate(cursor, from) < 0 && guard < 48) {
      cursor = nextOccurrence(cursor, schedule.cadence);
      guard += 1;
    }
    while (compareDate(cursor, from) > 0 && guard < 96) {
      const previous = previousOccurrence(cursor, schedule.cadence);
      if (compareDate(previous, from) < 0) break;
      cursor = previous;
      guard += 1;
    }
    while (compareDate(cursor, to) <= 0 && guard < 80) {
      if (compareDate(cursor, from) >= 0) {
        events.push({
          id: `${schedule.id}-${cursor}`,
          date: cursor,
          name: schedule.name,
          amount: schedule.amount,
          kind: schedule.kind,
          scheduleId: schedule.id,
        });
      }
      cursor = nextOccurrence(cursor, schedule.cadence);
      guard += 1;
    }
  }
  return events.sort(
    (a, b) => compareDate(a.date, b.date) || a.name.localeCompare(b.name),
  );
}

export function monthGrid(year: number, month: number): (string | null)[] {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const lead = first.getUTCDay();
  const count = daysInMonth(year, month);
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= count; day += 1) {
    cells.push(
      `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    );
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function upcoming(events: CalendarEvent[], asOf: string, days: number) {
  const end = addDays(asOf, days);
  return events.filter(
    event =>
      compareDate(event.date, asOf) >= 0 && compareDate(event.date, end) <= 0,
  );
}
