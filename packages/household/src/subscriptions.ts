import { monthKey } from './dates';
import type { Transaction } from './types';

export type Subscription = {
  payee: string;
  monthly: number;
  annual: number;
  lastAmount: number;
  previousAmount: number | null;
  priceChanged: boolean;
  lastDate: string;
  charges: number;
};

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  }
  return sorted[mid];
}

export function detectSubscriptions(
  transactions: Transaction[],
): Subscription[] {
  const groups = new Map<string, Transaction[]>();
  for (const transaction of transactions) {
    if (transaction.amount >= 0) continue;
    const list = groups.get(transaction.payee) ?? [];
    list.push(transaction);
    groups.set(transaction.payee, list);
  }

  const found: Subscription[] = [];
  for (const [payee, charges] of groups) {
    const months = new Set(charges.map(charge => monthKey(charge.date)));
    if (months.size < 3) continue;
    const amounts = charges.map(charge => Math.abs(charge.amount));
    const typical = median(amounts);
    const spread = Math.max(...amounts) - Math.min(...amounts);
    const perMonth = charges.length / months.size;
    if (perMonth > 1.4) continue;
    if (spread > Math.max(200, typical * 0.2)) continue;
    const ordered = [...charges].sort((a, b) => a.date.localeCompare(b.date));
    const last = ordered[ordered.length - 1];
    const previous = ordered.length > 1 ? ordered[ordered.length - 2] : null;
    const lastAmount = Math.abs(last.amount);
    const earlier = ordered.slice(0, -1).map(charge => Math.abs(charge.amount));
    const previousAmount = earlier.length
      ? median(earlier)
      : previous
        ? Math.abs(previous.amount)
        : null;
    found.push({
      payee,
      monthly: typical,
      annual: typical * 12,
      lastAmount,
      previousAmount,
      priceChanged:
        previousAmount !== null && Math.abs(lastAmount - previousAmount) >= 50,
      lastDate: last.date,
      charges: charges.length,
    });
  }
  return found.sort((a, b) => b.monthly - a.monthly);
}
