import { monthKey } from './dates';
import { sum } from './money';
import type { Books } from './types';

export function netWorth(books: Books): number {
  return sum(books.accounts.map(account => account.balance));
}

export function monthlySpend(
  books: Books,
  month = books.asOf.slice(0, 7),
): number {
  return books.transactions
    .filter(
      transaction =>
        monthKey(transaction.date) === month && transaction.amount < 0,
    )
    .reduce((total, transaction) => total + Math.abs(transaction.amount), 0);
}

export function budgetProgress(books: Books): {
  budgeted: number;
  spent: number;
  ratio: number;
} {
  const budgeted = sum(books.budget.map(line => line.budgeted));
  const spent = sum(books.budget.map(line => line.spent));
  return {
    budgeted,
    spent,
    ratio: budgeted === 0 ? 0 : spent / budgeted,
  };
}

export function combinedNetWorth(personal: Books, business: Books): number {
  return netWorth(personal) + netWorth(business);
}

export function spendByCategory(
  books: Books,
  month = books.asOf.slice(0, 7),
): { category: string; amount: number }[] {
  const buckets = new Map<string, number>();
  for (const transaction of books.transactions) {
    if (monthKey(transaction.date) !== month || transaction.amount >= 0) {
      continue;
    }
    buckets.set(
      transaction.category,
      (buckets.get(transaction.category) ?? 0) + Math.abs(transaction.amount),
    );
  }
  return [...buckets.entries()]
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);
}
