import { mkdirSync } from 'node:fs';

import * as api from '@actual-app/api';
import { booksFromActual, sampleBooks } from '@actual-app/household';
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
    if (this.config.dataDir) {
      mkdirSync(this.config.dataDir, { recursive: true });
    }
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
          offbudget: account.offbudget,
          closed: account.closed,
          balance,
        });
      }
      const payees = await api.getPayees();
      const categories = await api.getCategories();
      const transactions = [];
      for (const account of accounts) {
        const rows = await api.getTransactions(
          account.id,
          '2020-01-01',
          '2030-12-31',
        );
        for (const row of rows) {
          transactions.push({
            id: row.id,
            account: account.id,
            date: row.date,
            amount: row.amount ?? 0,
            payee: row.payee,
            imported_payee: row.imported_payee,
            category: row.category,
            notes: row.notes,
          });
        }
      }
      if (mapped.length === 0) return sampleBooks(entity);
      const asOf = new Date().toISOString().slice(0, 10);
      return booksFromActual({
        entity,
        name: this.config.entities[entity],
        asOf,
        accounts: mapped,
        payees,
        categories,
        transactions,
        schedules: [],
        budgetCells: [],
        history: [
          {
            date: asOf,
            value: mapped.reduce(
              (total, account) => total + account.balance,
              0,
            ),
          },
        ],
      });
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
