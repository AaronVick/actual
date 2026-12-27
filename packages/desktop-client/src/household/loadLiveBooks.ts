import { send } from '@actual-app/core/platform/client/connection';
import { q } from '@actual-app/core/shared/query';
import { booksFromActual, monthEnds, netWorth } from '@actual-app/household';
import type { Books, EntityId } from '@actual-app/household';

import { aqlQuery } from '#queries/aqlQuery';

type BudgetFile = { id: string; name: string };

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function entityName(entity: EntityId): string {
  return entity === 'personal' ? 'Personal' : 'AaronVick';
}

export async function listBudgetFiles(): Promise<BudgetFile[]> {
  return send('get-budgets');
}

export async function findEntityBudget(
  entity: EntityId,
): Promise<BudgetFile | undefined> {
  const wanted = entityName(entity).toLowerCase();
  const budgets = await listBudgetFiles();
  return budgets.find(budget => budget.name.toLowerCase() === wanted);
}

export async function loadOpenBooks(
  entity: EntityId,
  budgetName: string,
): Promise<Books> {
  const asOf = today();
  const accounts = await send('accounts-get');
  const withBalances = [];
  for (const account of accounts) {
    if (account.closed) continue;
    const balance = await send('account-balance', {
      id: account.id,
      cutoff: asOf,
    });
    withBalances.push({
      id: account.id,
      name: account.name,
      offbudget: account.offbudget,
      closed: account.closed,
      balance,
    });
  }

  const payees = await send('payees-get');
  const categories = await send('get-categories');
  const { data: transactions } = await aqlQuery(
    q('transactions')
      .filter({ tombstone: false })
      .select('*')
      .options({ splits: 'all' }),
  );
  const { data: schedules } = await aqlQuery(q('schedules').select('*'));
  const month = asOf.slice(0, 7);
  const budgetCells = (await send('envelope-budget-month', { month })) ?? [];

  const history = [];
  for (const date of monthEnds(asOf)) {
    let value = 0;
    for (const account of accounts) {
      if (account.closed) continue;
      value += await send('account-balance', { id: account.id, cutoff: date });
    }
    history.push({ date, value });
  }
  if (history.length === 0) {
    history.push({
      date: asOf,
      value: netWorth({
        entity,
        name: budgetName,
        asOf,
        accounts: withBalances.map(account => ({
          id: account.id,
          name: account.name,
          kind: 'checking',
          balance: account.balance,
          offBudget: Boolean(account.offbudget),
        })),
        transactions: [],
        schedules: [],
        holdings: [],
        debts: [],
        goals: [],
        budget: [],
        categories: [],
        netWorthHistory: [],
      }),
    });
  }

  return booksFromActual({
    entity,
    name: budgetName,
    asOf,
    accounts: withBalances,
    payees,
    categories: categories.list,
    transactions,
    schedules,
    budgetCells,
    history,
  });
}
