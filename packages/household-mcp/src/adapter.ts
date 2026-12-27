import {
  accountantCsv,
  allocation,
  cashFlow,
  collectAlerts,
  combinedNetWorth,
  detectSubscriptions,
  expandSchedules,
  forecastCash,
  isEntityId,
  netWorth,
  performance,
  profitAndLoss,
  runWhatIf,
  sampleBooks,
  searchTransactions,
  taxReport,
  upcoming,
} from '@actual-app/household';
import type {
  Books,
  EntityId,
  Schedule,
  Transaction,
} from '@actual-app/household';

export type Query = {
  from?: string;
  to?: string;
  payee?: string;
  category?: string;
  text?: string;
};

export type BooksAdapter = {
  books(entity: EntityId): Promise<Books>;
  addTransaction(
    entity: EntityId,
    transaction: Omit<Transaction, 'id'>,
  ): Promise<Transaction>;
  categorize(
    entity: EntityId,
    id: string,
    category: string,
  ): Promise<Transaction>;
  createSchedule(
    entity: EntityId,
    schedule: Omit<Schedule, 'id'>,
  ): Promise<Schedule>;
};

export class SampleAdapter implements BooksAdapter {
  private stores = {
    personal: sampleBooks('personal'),
    aaronvick: sampleBooks('aaronvick'),
  };

  async books(entity: EntityId): Promise<Books> {
    return structuredClone(this.stores[entity]);
  }

  async addTransaction(
    entity: EntityId,
    transaction: Omit<Transaction, 'id'>,
  ): Promise<Transaction> {
    const created = { ...transaction, id: `mcp-${Date.now()}` };
    this.stores[entity].transactions.push(created);
    return created;
  }

  async categorize(
    entity: EntityId,
    id: string,
    category: string,
  ): Promise<Transaction> {
    const transaction = this.stores[entity].transactions.find(
      item => item.id === id,
    );
    if (!transaction) throw new Error(`Unknown transaction ${id}`);
    transaction.category = category;
    return { ...transaction };
  }

  async createSchedule(
    entity: EntityId,
    schedule: Omit<Schedule, 'id'>,
  ): Promise<Schedule> {
    const created = { ...schedule, id: `mcp-schedule-${Date.now()}` };
    this.stores[entity].schedules.push(created);
    return created;
  }
}

export function requireEntity(value: unknown): EntityId {
  if (typeof value !== 'string' || !isEntityId(value)) {
    throw new Error('entity must be personal or aaronvick');
  }
  return value;
}

export async function readTool(
  adapter: BooksAdapter,
  name: string,
  args: Record<string, unknown>,
): Promise<unknown> {
  if (name === 'combined_net_worth') {
    const personal = await adapter.books('personal');
    const business = await adapter.books('aaronvick');
    return {
      personal: netWorth(personal),
      aaronvick: netWorth(business),
      combined: combinedNetWorth(personal, business),
    };
  }

  const entity = requireEntity(args.entity);
  const books = await adapter.books(entity);

  switch (name) {
    case 'list_accounts':
      return books.accounts;
    case 'query_transactions': {
      const query = args as Query;
      return searchTransactions(books.transactions, {
        text: query.text ?? query.payee,
        category: query.category,
        from: query.from,
        to: query.to,
      });
    }
    case 'budget_vs_actual':
      return books.budget;
    case 'profit_and_loss':
      if (entity !== 'aaronvick') {
        throw new Error('P&L is only available for aaronvick');
      }
      return profitAndLoss(
        books,
        String(args.period ?? books.asOf.slice(0, 7)),
      );
    case 'cash_flow':
      return cashFlow(books, String(args.period ?? books.asOf.slice(0, 7)));
    case 'cash_flow_forecast':
      return forecastCash(books, Number(args.days ?? 90));
    case 'upcoming_bills':
      return upcoming(
        expandSchedules(books.schedules, books.asOf, '2027-03-31'),
        books.asOf,
        Number(args.days ?? 30),
      );
    case 'subscriptions':
      return detectSubscriptions(books.transactions);
    case 'alerts':
      return collectAlerts(books);
    case 'net_worth':
      return { entity, value: netWorth(books), history: books.netWorthHistory };
    case 'goals':
      return books.goals;
    case 'investments':
      return {
        holdings: books.holdings,
        performance: performance(books.holdings),
        allocation: allocation(books.holdings),
      };
    case 'tax_report':
      if (entity !== 'aaronvick') {
        throw new Error('Tax report is only available for aaronvick');
      }
      return taxReport(books, String(args.year ?? '2026'));
    case 'accountant_csv':
      if (entity !== 'aaronvick') {
        throw new Error('Accountant export is only available for aaronvick');
      }
      return { csv: accountantCsv(books, String(args.year ?? '2026')) };
    case 'what_if':
      return runWhatIf(books, {
        purchase: typeof args.purchase === 'number' ? args.purchase : undefined,
        cancelPayee:
          typeof args.cancelPayee === 'string' ? args.cancelPayee : undefined,
        extraSavings:
          typeof args.extraSavings === 'number' ? args.extraSavings : undefined,
        extraDebtPayment:
          typeof args.extraDebtPayment === 'number'
            ? args.extraDebtPayment
            : undefined,
      });
    case 'search':
      return searchTransactions(books.transactions, {
        text: typeof args.text === 'string' ? args.text : undefined,
        tag: typeof args.tag === 'string' ? args.tag : undefined,
      });
    default:
      throw new Error(`Unknown read tool ${name}`);
  }
}

export const READ_TOOLS = [
  'list_accounts',
  'query_transactions',
  'budget_vs_actual',
  'profit_and_loss',
  'cash_flow',
  'cash_flow_forecast',
  'upcoming_bills',
  'subscriptions',
  'alerts',
  'net_worth',
  'combined_net_worth',
  'goals',
  'investments',
  'tax_report',
  'accountant_csv',
  'what_if',
  'search',
] as const;

export const WRITE_TOOLS = [
  'add_transaction',
  'categorize_transaction',
  'import_transactions',
  'create_schedule',
  'record_owner_transfer',
] as const;
