import { monthKey } from './dates';
import { detectSubscriptions } from './subscriptions';
import type { Books, Transaction } from './types';

export type Alert = {
  id: string;
  kind: 'price-change' | 'anomaly' | 'budget' | 'low-cash';
  title: string;
  detail: string;
  severity: 'info' | 'warn';
};

export function spendAnomalies(
  transactions: Transaction[],
  asOf: string,
): Alert[] {
  const month = asOf.slice(0, 7);
  const current = new Map<string, number>();
  const history = new Map<string, number[]>();
  const months = new Set(
    transactions
      .map(transaction => monthKey(transaction.date))
      .filter(key => key !== month),
  );
  for (const transaction of transactions) {
    if (transaction.amount >= 0) continue;
    const key = monthKey(transaction.date);
    if (key === month) {
      current.set(
        transaction.category,
        (current.get(transaction.category) ?? 0) + Math.abs(transaction.amount),
      );
    }
  }
  for (const key of months) {
    const bucket = new Map<string, number>();
    for (const transaction of transactions) {
      if (transaction.amount >= 0 || monthKey(transaction.date) !== key) {
        continue;
      }
      bucket.set(
        transaction.category,
        (bucket.get(transaction.category) ?? 0) + Math.abs(transaction.amount),
      );
    }
    for (const [category, amount] of bucket) {
      const list = history.get(category) ?? [];
      list.push(amount);
      history.set(category, list);
    }
  }

  const alerts: Alert[] = [];
  for (const [category, amount] of current) {
    const prior = history.get(category) ?? [];
    if (prior.length < 2) continue;
    const average =
      prior.reduce((total, value) => total + value, 0) / prior.length;
    if (amount > average * 1.6 && amount - average > 15000) {
      alerts.push({
        id: `anomaly-${category}`,
        kind: 'anomaly',
        title: `${category} is running high`,
        detail: `This month is well above the recent average for ${category}.`,
        severity: 'warn',
      });
    }
  }
  return alerts;
}

export function collectAlerts(books: Books): Alert[] {
  const alerts: Alert[] = [];
  for (const subscription of detectSubscriptions(books.transactions)) {
    if (subscription.priceChanged) {
      alerts.push({
        id: `price-${subscription.payee}`,
        kind: 'price-change',
        title: `${subscription.payee} changed price`,
        detail: `Latest charge differs from the previous one.`,
        severity: 'warn',
      });
    }
  }
  alerts.push(...spendAnomalies(books.transactions, books.asOf));
  for (const line of books.budget) {
    if (line.spent > line.budgeted) {
      alerts.push({
        id: `budget-${line.category}`,
        kind: 'budget',
        title: `${line.category} is over budget`,
        detail: `Spent more than the amount set for ${line.category}.`,
        severity: 'warn',
      });
    }
  }
  return alerts;
}
