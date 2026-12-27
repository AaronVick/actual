import type { Debt } from './types';

export type PayoffStrategy = 'avalanche' | 'snowball';

export type PayoffMonth = {
  month: number;
  remaining: number;
  interest: number;
  paid: number;
};

export type PayoffPlan = {
  strategy: PayoffStrategy;
  months: number;
  totalInterest: number;
  schedule: PayoffMonth[];
  order: string[];
};

function orderDebts(debts: Debt[], strategy: PayoffStrategy): Debt[] {
  const copy = debts.map(debt => ({ ...debt }));
  if (strategy === 'avalanche') {
    copy.sort((a, b) => b.apr - a.apr || a.balance - b.balance);
  } else {
    copy.sort((a, b) => a.balance - b.balance || b.apr - a.apr);
  }
  return copy;
}

export function payoffPlan(
  debts: Debt[],
  extra: number,
  strategy: PayoffStrategy,
): PayoffPlan {
  const working = orderDebts(debts, strategy).map(debt => ({
    ...debt,
    balance: debt.balance,
  }));
  const schedule: PayoffMonth[] = [];
  let totalInterest = 0;
  let month = 0;
  const maxMonths = 600;

  while (working.some(debt => debt.balance > 0) && month < maxMonths) {
    month += 1;
    let interest = 0;
    let paid = 0;
    for (const debt of working) {
      if (debt.balance <= 0) continue;
      const charge = Math.round(debt.balance * (debt.apr / 12));
      debt.balance += charge;
      interest += charge;
    }
    let pool =
      extra +
      working.reduce(
        (total, debt) => total + (debt.balance > 0 ? debt.minimum : 0),
        0,
      );
    for (const debt of working) {
      if (debt.balance <= 0 || pool <= 0) continue;
      const payment = Math.min(debt.balance, debt.minimum, pool);
      debt.balance -= payment;
      pool -= payment;
      paid += payment;
    }
    for (const debt of working) {
      if (debt.balance <= 0 || pool <= 0) continue;
      const payment = Math.min(debt.balance, pool);
      debt.balance -= payment;
      pool -= payment;
      paid += payment;
    }
    totalInterest += interest;
    schedule.push({
      month,
      remaining: working.reduce(
        (total, debt) => total + Math.max(0, debt.balance),
        0,
      ),
      interest,
      paid,
    });
  }

  return {
    strategy,
    months: month,
    totalInterest,
    schedule,
    order: working.map(debt => debt.name),
  };
}
