import type { Transaction } from './types';

export type SearchQuery = {
  text?: string;
  tag?: string;
  category?: string;
  from?: string;
  to?: string;
  minAmount?: number;
  maxAmount?: number;
};

export function searchTransactions(
  transactions: Transaction[],
  query: SearchQuery,
): Transaction[] {
  const text = query.text?.trim().toLowerCase() ?? '';
  return transactions
    .filter(transaction => {
      if (query.tag && !transaction.tags.includes(query.tag)) return false;
      if (query.category && transaction.category !== query.category) {
        return false;
      }
      if (query.from && transaction.date < query.from) return false;
      if (query.to && transaction.date > query.to) return false;
      if (
        query.minAmount !== undefined &&
        transaction.amount < query.minAmount
      ) {
        return false;
      }
      if (
        query.maxAmount !== undefined &&
        transaction.amount > query.maxAmount
      ) {
        return false;
      }
      if (!text) return true;
      const haystack = [
        transaction.payee,
        transaction.category,
        transaction.notes,
        transaction.tags.join(' '),
        transaction.date,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(text);
    })
    .sort(
      (left, right) =>
        right.date.localeCompare(left.date) || right.id.localeCompare(left.id),
    );
}
