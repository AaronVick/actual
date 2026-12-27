import { expandSchedules } from './calendar';
import { addDays } from './dates';
import { sum } from './money';
import type { Books } from './types';

export type ForecastPoint = {
  date: string;
  balance: number;
  inflow: number;
  outflow: number;
};

export function cashBalance(books: Books): number {
  return sum(
    books.accounts
      .filter(
        account => account.kind === 'checking' || account.kind === 'savings',
      )
      .map(account => account.balance),
  );
}

export function averageDailySpend(books: Books, days = 60): number {
  const start = addDays(books.asOf, -days);
  const spend = books.transactions
    .filter(
      transaction =>
        transaction.date >= start &&
        transaction.date <= books.asOf &&
        transaction.amount < 0 &&
        transaction.category !== 'Owner distribution' &&
        transaction.category !== 'Owner contribution',
    )
    .reduce((total, transaction) => total + Math.abs(transaction.amount), 0);
  return Math.round(spend / days);
}

export function forecastCash(books: Books, horizonDays = 90): ForecastPoint[] {
  const startBalance = cashBalance(books);
  const events = expandSchedules(
    books.schedules,
    addDays(books.asOf, 1),
    addDays(books.asOf, horizonDays),
  );
  const byDate = new Map<string, { inflow: number; outflow: number }>();
  for (const event of events) {
    const bucket = byDate.get(event.date) ?? { inflow: 0, outflow: 0 };
    if (event.amount >= 0) bucket.inflow += event.amount;
    else bucket.outflow += Math.abs(event.amount);
    byDate.set(event.date, bucket);
  }

  const daily = averageDailySpend(books);
  const points: ForecastPoint[] = [];
  let balance = startBalance;
  for (let day = 1; day <= horizonDays; day += 1) {
    const date = addDays(books.asOf, day);
    const bucket = byDate.get(date) ?? { inflow: 0, outflow: 0 };
    const discretionary = daily;
    balance += bucket.inflow - bucket.outflow - discretionary;
    points.push({
      date,
      balance,
      inflow: bucket.inflow,
      outflow: bucket.outflow + discretionary,
    });
  }
  return points;
}

export function lowestPoint(points: ForecastPoint[]): ForecastPoint | null {
  if (points.length === 0) return null;
  return points.reduce((low, point) =>
    point.balance < low.balance ? point : low,
  );
}
