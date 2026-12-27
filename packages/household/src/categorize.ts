import type { Transaction } from './types';

export type CategoryRule = {
  id: string;
  contains: string;
  category: string;
  learned: boolean;
};

export function applyRules(
  transaction: Pick<Transaction, 'payee' | 'category'>,
  rules: CategoryRule[],
): string {
  const payee = transaction.payee.toLowerCase();
  const match = rules.find(rule => payee.includes(rule.contains.toLowerCase()));
  return match?.category ?? transaction.category;
}

export function learnFromEdit(
  rules: CategoryRule[],
  payee: string,
  category: string,
): CategoryRule[] {
  const contains = payee.trim();
  if (!contains) return rules;
  const existing = rules.find(
    rule => rule.contains.toLowerCase() === contains.toLowerCase(),
  );
  if (existing) {
    return rules.map(rule =>
      rule.id === existing.id ? { ...rule, category, learned: true } : rule,
    );
  }
  return [
    ...rules,
    {
      id: `learned-${contains.toLowerCase()}`,
      contains,
      category,
      learned: true,
    },
  ];
}

export function categorizeAll(
  transactions: Transaction[],
  rules: CategoryRule[],
): Transaction[] {
  return transactions.map(transaction => ({
    ...transaction,
    category: applyRules(transaction, rules),
  }));
}
