export type EntityId = 'personal' | 'aaronvick';

export type AccountKind =
  | 'checking'
  | 'savings'
  | 'credit'
  | 'investment'
  | 'loan';

export type Account = {
  id: string;
  name: string;
  kind: AccountKind;
  balance: number;
  offBudget: boolean;
};

export type Transaction = {
  id: string;
  accountId: string;
  date: string;
  payee: string;
  category: string;
  amount: number;
  notes: string;
  tags: string[];
  importedId?: string;
};

export type Schedule = {
  id: string;
  name: string;
  payee: string;
  amount: number;
  nextDate: string;
  cadence: 'weekly' | 'biweekly' | 'monthly' | 'yearly';
  kind: 'bill' | 'payday' | 'income' | 'subscription';
};

export type Holding = {
  symbol: string;
  name: string;
  shares: number;
  price: number;
  costBasis: number;
  assetClass: string;
};

export type Debt = {
  id: string;
  name: string;
  balance: number;
  apr: number;
  minimum: number;
};

export type Goal = {
  id: string;
  name: string;
  target: number;
  saved: number;
  monthly: number;
  kind: 'sinking' | 'emergency' | 'purchase';
};

export type BudgetLine = {
  category: string;
  budgeted: number;
  spent: number;
};

export type OwnerTransfer = {
  id: string;
  date: string;
  amount: number;
  direction: 'contribution' | 'distribution';
  note: string;
};

export type Books = {
  entity: EntityId;
  name: string;
  asOf: string;
  accounts: Account[];
  transactions: Transaction[];
  schedules: Schedule[];
  holdings: Holding[];
  debts: Debt[];
  goals: Goal[];
  budget: BudgetLine[];
  categories: string[];
  netWorthHistory: { date: string; value: number }[];
};
