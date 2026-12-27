import * as api from '@actual-app/api';
import { sampleBooks } from '@actual-app/household';
import type {
  Books,
  EntityId,
  Schedule,
  Transaction,
} from '@actual-app/household';

import type { BooksAdapter } from './adapter';
import type { McpConfig } from './config';

/**
 * Loads one Actual budget at a time. Sample overlays stay available when a
 * named budget is missing, so the MCP tools still answer on a fresh Mac.
 */
export class ActualAdapter implements BooksAdapter {
  private queue: Promise<unknown> = Promise.resolve();
  private ready = false;

  constructor(private config: McpConfig) {}

  private run<T>(work: () => Promise<T>): Promise<T> {
    const next = this.queue.then(work, work);
    this.queue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  private async ensure(): Promise<void> {
    if (this.ready) return;
    if (this.config.serverURL) {
      if (!this.config.password) {
        throw new Error('ACTUAL_PASSWORD is required when a server URL is set');
      }
      await api.init({
        ...(this.config.dataDir ? { dataDir: this.config.dataDir } : {}),
        serverURL: this.config.serverURL,
        password: this.config.password,
      });
    } else {
      await api.init(
        this.config.dataDir ? { dataDir: this.config.dataDir } : {},
      );
    }
    this.ready = true;
  }

  private async load(entity: EntityId): Promise<boolean> {
    await this.ensure();
    const budgets = await api.getBudgets();
    const wanted = this.config.entities[entity].toLowerCase();
    const match = budgets.find(
      budget =>
        budget.id === this.config.entities[entity] ||
        budget.name?.toLowerCase() === wanted ||
        budget.cloudFileId === this.config.entities[entity],
    );
    if (!match) return false;
    const budgetId = match.id ?? match.cloudFileId;
    await api.loadBudget(budgetId);
    return true;
  }

  books(entity: EntityId): Promise<Books> {
    return this.run(async () => {
      const loaded = await this.load(entity);
      if (!loaded) return sampleBooks(entity);
      const accounts = await api.getAccounts();
      const mapped = [];
      for (const account of accounts) {
        const balance = await api.getAccountBalance(account.id);
        mapped.push({
          id: account.id,
          name: account.name,
          kind: 'checking' as const,
          balance,
          offBudget: Boolean(account.offbudget),
        });
      }
      const payees = await api.getPayees();
      const categories = await api.getCategories();
      const payeeName = new Map(payees.map(payee => [payee.id, payee.name]));
      const categoryName = new Map(
        categories.map(category => [category.id, category.name]),
      );
      const transactions: Transaction[] = [];
      for (const account of accounts) {
        const rows = await api.getTransactions(
          account.id,
          '2020-01-01',
          '2030-12-31',
        );
        for (const row of rows) {
          transactions.push({
            id: row.id,
            accountId: account.id,
            date: row.date,
            payee:
              (row.payee ? payeeName.get(row.payee) : undefined) ??
              row.imported_payee ??
              '',
            category: row.category
              ? (categoryName.get(row.category) ?? '')
              : '',
            amount: row.amount ?? 0,
            notes: row.notes ?? '',
            tags: [],
          });
        }
      }
      const fallback = sampleBooks(entity);
      return {
        ...fallback,
        accounts: mapped.length ? mapped : fallback.accounts,
        transactions: transactions.length
          ? transactions
          : fallback.transactions,
      };
    });
  }

  addTransaction(
    entity: EntityId,
    transaction: Omit<Transaction, 'id'>,
  ): Promise<Transaction> {
    return this.run(async () => {
      const loaded = await this.load(entity);
      if (!loaded) {
        throw new Error(`Budget for ${entity} is not on this server`);
      }
      await api.addTransactions(transaction.accountId, [
        {
          date: transaction.date,
          amount: transaction.amount,
          payee_name: transaction.payee,
          notes: transaction.notes,
          imported_id: transaction.importedId,
        },
      ]);
      return {
        ...transaction,
        id: transaction.importedId ?? `added-${Date.now()}`,
      };
    });
  }

  categorize(
    entity: EntityId,
    id: string,
    category: string,
  ): Promise<Transaction> {
    return this.run(async () => {
      const loaded = await this.load(entity);
      if (!loaded) {
        throw new Error(`Budget for ${entity} is not on this server`);
      }
      const categories = await api.getCategories();
      const match = categories.find(item => item.name === category);
      if (!match) throw new Error(`Unknown category ${category}`);
      await api.updateTransaction(id, { category: match.id });
      return {
        id,
        accountId: '',
        date: '',
        payee: '',
        category,
        amount: 0,
        notes: '',
        tags: [],
      };
    });
  }

  createSchedule(
    entity: EntityId,
    schedule: Omit<Schedule, 'id'>,
  ): Promise<Schedule> {
    return this.run(async () => {
      const loaded = await this.load(entity);
      if (!loaded) {
        throw new Error(`Budget for ${entity} is not on this server`);
      }
      const payees = await api.getPayees();
      const payee = payees.find(item => item.name === schedule.payee);
      const id = await api.createSchedule({
        name: schedule.name,
        posts_transaction: false,
        amount: schedule.amount,
        amountOp: 'is',
        ...(payee ? { payee: payee.id } : {}),
        date: {
          frequency:
            schedule.cadence === 'biweekly' ? 'weekly' : schedule.cadence,
          interval: schedule.cadence === 'biweekly' ? 2 : 1,
          start: schedule.nextDate,
          patterns: [],
          skipWeekend: false,
          weekendSolveMode: 'after',
          endMode: 'never',
        },
      });
      return { ...schedule, id };
    });
  }
}
