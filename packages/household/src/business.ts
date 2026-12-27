import { monthKey } from './dates';
import type { Books, OwnerTransfer, Transaction } from './types';

export type StatementLine = {
  category: string;
  amount: number;
};

export type ProfitAndLoss = {
  period: string;
  income: number;
  expenses: number;
  net: number;
  lines: StatementLine[];
};

const INCOME = new Set(['Consulting income', 'Income']);

export function profitAndLoss(books: Books, period: string): ProfitAndLoss {
  const matches = books.transactions.filter(transaction =>
    period.length === 4
      ? transaction.date.startsWith(period)
      : monthKey(transaction.date) === period,
  );
  const lines = new Map<string, number>();
  let income = 0;
  let expenses = 0;
  for (const transaction of matches) {
    if (
      transaction.category === 'Owner contribution' ||
      transaction.category === 'Owner distribution'
    ) {
      continue;
    }
    lines.set(
      transaction.category,
      (lines.get(transaction.category) ?? 0) + transaction.amount,
    );
    if (transaction.amount > 0 || INCOME.has(transaction.category)) {
      income += transaction.amount;
    } else {
      expenses += Math.abs(transaction.amount);
    }
  }
  return {
    period,
    income,
    expenses,
    net: income - expenses,
    lines: [...lines.entries()]
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => a.category.localeCompare(b.category)),
  };
}

export function cashFlow(
  books: Books,
  period: string,
): {
  inflow: number;
  outflow: number;
  net: number;
} {
  const matches = books.transactions.filter(transaction =>
    period.length === 4
      ? transaction.date.startsWith(period)
      : monthKey(transaction.date) === period,
  );
  const inflow = matches
    .filter(transaction => transaction.amount > 0)
    .reduce((total, transaction) => total + transaction.amount, 0);
  const outflow = matches
    .filter(transaction => transaction.amount < 0)
    .reduce((total, transaction) => total + Math.abs(transaction.amount), 0);
  return { inflow, outflow, net: inflow - outflow };
}

export function ownerTransfers(books: Books): OwnerTransfer[] {
  return books.transactions
    .filter(
      transaction =>
        transaction.category === 'Owner contribution' ||
        transaction.category === 'Owner distribution',
    )
    .map(transaction => ({
      id: transaction.id,
      date: transaction.date,
      amount: Math.abs(transaction.amount),
      direction:
        transaction.category === 'Owner contribution'
          ? 'contribution'
          : 'distribution',
      note: transaction.notes || transaction.payee,
    }));
}

export function taxReport(
  books: Books,
  year: string,
): {
  year: string;
  deductible: number;
  income: number;
  rows: Transaction[];
} {
  const rows = books.transactions.filter(
    transaction =>
      transaction.date.startsWith(year) &&
      transaction.tags.includes('tax-deductible'),
  );
  const deductible = rows
    .filter(transaction => transaction.amount < 0)
    .reduce((total, transaction) => total + Math.abs(transaction.amount), 0);
  const income = books.transactions
    .filter(
      transaction =>
        transaction.date.startsWith(year) &&
        transaction.amount > 0 &&
        transaction.category !== 'Owner contribution',
    )
    .reduce((total, transaction) => total + transaction.amount, 0);
  return { year, deductible, income, rows };
}

export function accountantCsv(books: Books, year: string): string {
  const header = 'date,payee,category,amount,tags,notes';
  const rows = books.transactions
    .filter(transaction => transaction.date.startsWith(year))
    .map(transaction =>
      [
        transaction.date,
        csv(transaction.payee),
        csv(transaction.category),
        (transaction.amount / 100).toFixed(2),
        csv(transaction.tags.join(' ')),
        csv(transaction.notes),
      ].join(','),
    );
  return [header, ...rows].join('\n');
}

function csv(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
  return value;
}
