import type {
  Account,
  AccountKind,
  Books,
  BudgetLine,
  Debt,
  EntityId,
  Goal,
  Holding,
  Schedule,
  Transaction,
} from './types';

export type ActualAccount = {
  id: string;
  name: string;
  offbudget?: boolean | 0 | 1;
  closed?: boolean | 0 | 1;
  balance: number;
};

export type ActualPayee = { id: string; name: string };
export type ActualCategory = { id: string; name: string; is_income?: boolean };

export type ActualTransaction = {
  id: string;
  account: string;
  date: string;
  amount: number;
  payee?: string | null;
  imported_payee?: string;
  category?: string | null;
  notes?: string;
  transfer_id?: string | null;
  is_parent?: boolean;
};

export type ActualSchedule = {
  id: string;
  name?: string;
  next_date: string;
  completed?: boolean;
  _payee?: string | null;
  _amount?: number | { num1: number; num2: number };
  _date?: string | { frequency?: string; interval?: number };
};

export type BudgetCell = {
  name: string;
  value: number | string | boolean;
};

function kindFor(account: ActualAccount): AccountKind {
  const name = account.name.toLowerCase();
  if (
    account.balance < 0 ||
    name.includes('loan') ||
    name.includes('mortgage')
  ) {
    return name.includes('card') || name.includes('credit') ? 'credit' : 'loan';
  }
  if (name.includes('card') || name.includes('credit')) return 'credit';
  if (
    name.includes('ira') ||
    name.includes('401') ||
    name.includes('broker') ||
    name.includes('invest') ||
    name.includes('vanguard') ||
    name.includes('etrade') ||
    name.includes('e*trade') ||
    name.includes('robinhood') ||
    name.includes('acorns') ||
    name.includes('fidelity') ||
    name.includes('northwestern') ||
    name.includes('policy') ||
    name.includes('insurance') ||
    Boolean(account.offbudget)
  ) {
    return 'investment';
  }
  if (name.includes('saving')) return 'savings';
  return 'checking';
}

function scheduleAmount(value: ActualSchedule['_amount']): number {
  if (typeof value === 'number') return value;
  if (value && typeof value === 'object') return value.num1;
  return 0;
}

function cadenceFor(date: ActualSchedule['_date']): Schedule['cadence'] {
  if (!date || typeof date === 'string') return 'monthly';
  if (date.frequency === 'weekly' && (date.interval ?? 1) === 2) {
    return 'biweekly';
  }
  if (date.frequency === 'weekly') return 'weekly';
  if (date.frequency === 'yearly') return 'yearly';
  return 'monthly';
}

export function monthEnds(asOf: string, count = 6): string[] {
  const [year, month] = asOf.split('-').map(Number);
  const ends: string[] = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const date = new Date(Date.UTC(year, month - 1 - offset + 1, 0));
    const stamp = date.toISOString().slice(0, 10);
    ends.push(stamp > asOf ? asOf : stamp);
  }
  return ends;
}

export function booksFromActual(input: {
  entity: EntityId;
  name: string;
  asOf: string;
  accounts: ActualAccount[];
  payees: ActualPayee[];
  categories: ActualCategory[];
  transactions: ActualTransaction[];
  schedules: ActualSchedule[];
  budgetCells: BudgetCell[];
  history: { date: string; value: number }[];
}): Books {
  const payeeName = new Map(input.payees.map(payee => [payee.id, payee.name]));
  const categoryName = new Map(
    input.categories.map(category => [category.id, category.name]),
  );
  const accounts: Account[] = input.accounts
    .filter(account => !account.closed)
    .map(account => ({
      id: account.id,
      name: account.name,
      kind: kindFor(account),
      balance: account.balance,
      offBudget: Boolean(account.offbudget),
    }));

  const transactions: Transaction[] = input.transactions
    .filter(row => !row.is_parent)
    .map(row => ({
      id: row.id,
      accountId: row.account,
      date: row.date,
      payee:
        (row.payee ? payeeName.get(row.payee) : undefined) ??
        row.imported_payee ??
        '',
      category: row.category ? (categoryName.get(row.category) ?? '') : '',
      amount: row.amount,
      notes: row.notes ?? '',
      tags: [],
    }));

  const schedules: Schedule[] = input.schedules
    .filter(schedule => !schedule.completed)
    .map(schedule => {
      const amount = scheduleAmount(schedule._amount);
      const payee = schedule._payee
        ? (payeeName.get(schedule._payee) ?? schedule.name ?? '')
        : (schedule.name ?? '');
      return {
        id: schedule.id,
        name: schedule.name || payee || 'Schedule',
        payee,
        amount,
        nextDate: schedule.next_date,
        cadence: cadenceFor(schedule._date),
        kind: amount >= 0 ? 'income' : 'bill',
      };
    });

  const spent = new Map<string, number>();
  const month = input.asOf.slice(0, 7);
  for (const transaction of transactions) {
    if (!transaction.date.startsWith(month) || transaction.amount >= 0) {
      continue;
    }
    spent.set(
      transaction.category,
      (spent.get(transaction.category) ?? 0) + Math.abs(transaction.amount),
    );
  }

  const budget: BudgetLine[] = input.categories
    .filter(category => !category.is_income)
    .map(category => {
      const cell = input.budgetCells.find(
        item => item.name === `budget-${category.id}`,
      );
      const budgeted = typeof cell?.value === 'number' ? cell.value : 0;
      return {
        category: category.name,
        budgeted,
        spent: spent.get(category.name) ?? 0,
      };
    })
    .filter(line => line.budgeted !== 0 || line.spent !== 0);

  const goals: Goal[] = input.categories.flatMap(category => {
    const cell = input.budgetCells.find(
      item => item.name === `goal-${category.id}`,
    );
    const target = typeof cell?.value === 'number' ? cell.value : 0;
    if (target <= 0) return [];
    return [
      {
        id: category.id,
        name: category.name,
        target,
        saved: 0,
        monthly: 0,
        kind: 'sinking' as const,
      },
    ];
  });

  const holdings: Holding[] = accounts
    .filter(account => account.kind === 'investment' && account.balance > 0)
    .map(account => ({
      symbol: account.name,
      name: account.name,
      shares: 1,
      price: account.balance,
      costBasis: account.balance,
      assetClass: account.name.toLowerCase().includes('northwestern')
        ? 'Policy'
        : 'Account',
    }));

  const debts: Debt[] = accounts
    .filter(account => account.balance < 0)
    .map(account => ({
      id: account.id,
      name: account.name,
      balance: Math.abs(account.balance),
      apr: 0,
      minimum: 0,
    }));

  return {
    entity: input.entity,
    name: input.name,
    asOf: input.asOf,
    accounts,
    transactions,
    schedules,
    holdings,
    debts,
    goals,
    budget,
    categories: input.categories.map(category => category.name),
    netWorthHistory: input.history,
  };
}
