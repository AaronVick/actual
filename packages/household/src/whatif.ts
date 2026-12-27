import { forecastCash } from './forecast';
import type { ForecastPoint } from './forecast';
import type { Books } from './types';

export type Scenario = {
  purchase?: number;
  cancelPayee?: string;
  extraSavings?: number;
  extraDebtPayment?: number;
};

export type WhatIfResult = {
  baseline: ForecastPoint[];
  scenario: ForecastPoint[];
  baselineEnd: number;
  scenarioEnd: number;
  delta: number;
  savingsRate: number;
  emergencyMonths: number;
};

function monthlyIncome(books: Books): number {
  return books.transactions
    .filter(
      transaction =>
        transaction.amount > 0 && transaction.category !== 'Owner distribution',
    )
    .filter(transaction => transaction.date.startsWith(books.asOf.slice(0, 7)))
    .reduce((total, transaction) => total + transaction.amount, 0);
}

function monthlySpend(books: Books): number {
  return books.transactions
    .filter(transaction => transaction.amount < 0)
    .filter(transaction => transaction.date.startsWith(books.asOf.slice(0, 7)))
    .reduce((total, transaction) => total + Math.abs(transaction.amount), 0);
}

export function savingsRate(books: Books): number {
  const income = monthlyIncome(books);
  if (income === 0) return 0;
  return (income - monthlySpend(books)) / income;
}

export function emergencyMonths(books: Books): number {
  const savings = books.accounts
    .filter(account => account.kind === 'savings')
    .reduce((total, account) => total + account.balance, 0);
  const spend = monthlySpend(books);
  if (spend === 0) return 0;
  return savings / spend;
}

export function runWhatIf(
  books: Books,
  scenario: Scenario,
  horizonDays = 90,
): WhatIfResult {
  const baseline = forecastCash(books, horizonDays);
  const adjusted: Books = structuredClone(books);
  if (scenario.cancelPayee) {
    adjusted.schedules = adjusted.schedules.filter(
      schedule => schedule.payee !== scenario.cancelPayee,
    );
  }
  if (scenario.extraSavings) {
    adjusted.accounts = adjusted.accounts.map(account =>
      account.kind === 'savings'
        ? { ...account, balance: account.balance + scenario.extraSavings! }
        : account,
    );
  }
  let points = forecastCash(adjusted, horizonDays);
  if (scenario.purchase) {
    points = points.map(point => ({
      ...point,
      balance: point.balance - scenario.purchase!,
    }));
  }
  if (scenario.extraDebtPayment) {
    points = points.map((point, index) => ({
      ...point,
      balance:
        point.balance -
        scenario.extraDebtPayment! * Math.floor((index + 1) / 30),
    }));
  }
  const baselineEnd = baseline[baseline.length - 1]?.balance ?? 0;
  const scenarioEnd = points[points.length - 1]?.balance ?? 0;
  if (scenario.purchase) {
    adjusted.accounts = adjusted.accounts.map(account =>
      account.kind === 'checking'
        ? { ...account, balance: account.balance - scenario.purchase! }
        : account,
    );
  }
  return {
    baseline,
    scenario: points,
    baselineEnd,
    scenarioEnd,
    delta: scenarioEnd - baselineEnd,
    savingsRate: savingsRate(adjusted),
    emergencyMonths: emergencyMonths(adjusted),
  };
}
