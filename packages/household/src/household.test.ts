import { describe, expect, it } from 'vitest';

import { collectAlerts } from './alerts';
import { openBackup, sealBackup } from './backup';
import {
  accountantCsv,
  cashFlow,
  ownerTransfers,
  profitAndLoss,
  taxReport,
} from './business';
import { expandSchedules, monthGrid, upcoming } from './calendar';
import { applyRules, learnFromEdit } from './categorize';
import { payoffPlan } from './debt';
import { forecastCash, lowestPoint } from './forecast';
import { contribute, goalProgress } from './goals';
import { dedupeImport, parseCsv } from './importCsv';
import { allocation, performance, portfolioValue } from './investments';
import {
  combinedNetWorth,
  monthlySpend,
  netWorth,
  spendByCategory,
} from './metrics';
import { formatMoney } from './money';
import { attachReceipt, receiptsFor } from './receipts';
import { sampleBooks } from './sample';
import { searchTransactions } from './search';
import { detectSubscriptions } from './subscriptions';
import { runWhatIf } from './whatif';

const personal = sampleBooks('personal');
const business = sampleBooks('aaronvick');

describe('calendar', () => {
  it('expands monthly bills inside a window', () => {
    const events = expandSchedules(
      personal.schedules,
      '2026-12-27',
      '2027-01-31',
    );
    expect(
      events.some(
        event => event.name === 'Rent' && event.date === '2027-01-12',
      ),
    ).toBe(true);
    expect(
      upcoming(events, '2026-12-27', 3).some(event => event.name === 'iCloud'),
    ).toBe(true);
  });

  it('builds a Sunday-first month grid', () => {
    const grid = monthGrid(2026, 12);
    expect(grid.length % 7).toBe(0);
    expect(grid.filter(Boolean)).toHaveLength(31);
  });
});

describe('subscriptions', () => {
  it('detects recurring charges and flags a price change', () => {
    const found = detectSubscriptions(personal.transactions);
    const netflix = found.find(item => item.payee === 'Netflix');
    expect(netflix).toBeTruthy();
    expect(netflix?.priceChanged).toBe(true);
    expect(found.some(item => item.payee === 'Spotify')).toBe(true);
    expect(found.some(item => item.payee === 'Harbor Market')).toBe(false);
  });
});

describe('investments', () => {
  it('values the portfolio and allocation', () => {
    expect(portfolioValue(personal.holdings)).toBeGreaterThan(0);
    const perf = performance(personal.holdings);
    expect(perf.gain).toBe(perf.value - perf.cost);
    const slices = allocation(personal.holdings);
    expect(
      slices.reduce((total, slice) => total + slice.weight, 0),
    ).toBeCloseTo(1, 5);
  });
});

describe('debt', () => {
  it('pays debts off faster with extra payment', () => {
    const base = payoffPlan(personal.debts, 0, 'avalanche');
    const extra = payoffPlan(personal.debts, 20000, 'avalanche');
    expect(extra.months).toBeLessThan(base.months);
    expect(extra.totalInterest).toBeLessThan(base.totalInterest);
    const snowball = payoffPlan(personal.debts, 0, 'snowball');
    expect(snowball.order[0]).toBe('Everyday card');
    expect(base.order[0]).toBe('Everyday card');
  });
});

describe('forecast and what-if', () => {
  it('projects cash and compares a scenario', () => {
    const points = forecastCash(personal, 30);
    expect(points).toHaveLength(30);
    expect(lowestPoint(points)?.date).toBeTruthy();
    const result = runWhatIf(personal, {
      purchase: 50000,
      cancelPayee: 'Netflix',
    });
    expect(result.scenario).toHaveLength(90);
    expect(result.emergencyMonths).toBeGreaterThan(0);
    const saved = runWhatIf(personal, { extraSavings: 100000 });
    expect(saved.emergencyMonths).toBeGreaterThan(result.emergencyMonths);
  });
});

describe('metrics and business', () => {
  it('computes net worth, spend, and combined books', () => {
    expect(netWorth(personal)).toBe(
      personal.accounts.reduce((total, account) => total + account.balance, 0),
    );
    expect(monthlySpend(personal, '2026-12')).toBeGreaterThan(0);
    expect(spendByCategory(personal, '2026-12')[0].amount).toBeGreaterThan(0);
    expect(combinedNetWorth(personal, business)).toBe(
      netWorth(personal) + netWorth(business),
    );
  });

  it('builds P&L, tax report, and accountant CSV', () => {
    const pnl = profitAndLoss(business, '2026-12');
    expect(pnl.income).toBe(850000);
    expect(pnl.net).toBe(pnl.income - pnl.expenses);
    const year = profitAndLoss(business, '2026');
    expect(year.income).toBeGreaterThan(pnl.income);
    expect(cashFlow(business, '2026').inflow).toBeGreaterThan(0);
    expect(ownerTransfers(business).length).toBeGreaterThan(0);
    const tax = taxReport(business, '2026');
    expect(tax.deductible).toBeGreaterThan(0);
    expect(accountantCsv(business, '2026')).toContain('date,payee,category');
  });
});

describe('search, goals, rules, import, receipts, alerts', () => {
  it('searches payees and tags', () => {
    const netflix = searchTransactions(personal.transactions, {
      text: 'netflix',
    });
    expect(netflix.length).toBeGreaterThan(2);
    expect(netflix[0].date >= netflix[netflix.length - 1].date).toBe(true);
    expect(
      searchTransactions(business.transactions, { tag: 'tax-deductible' })
        .length,
    ).toBeGreaterThan(0);
  });

  it('tracks goal progress', () => {
    const goal = personal.goals[0];
    const progress = goalProgress(goal);
    expect(progress.ratio).toBeGreaterThan(0);
    expect(contribute(goal, 1000).saved).toBe(goal.saved + 1000);
  });

  it('learns a category from an edit', () => {
    const rules = learnFromEdit([], 'Harbor Market', 'Groceries');
    expect(
      applyRules(
        { payee: 'Harbor Market #12', category: 'Uncategorized' },
        rules,
      ),
    ).toBe('Groceries');
  });

  it('imports CSV and skips duplicates', () => {
    const rows = parseCsv(
      'date,payee,amount\n2026-12-08,Netflix,-17.99\n2026-12-26,New Cafe,-12.50',
    );
    const result = dedupeImport(personal.transactions, rows, 'checking');
    expect(result.skipped).toHaveLength(1);
    expect(result.accepted).toHaveLength(1);
    expect(result.accepted[0].amount).toBe(-1250);
  });

  it('stores receipts against a transaction', () => {
    const receipts = attachReceipt([], {
      id: 'r1',
      transactionId: 'p54',
      filename: 'netflix.pdf',
      mime: 'application/pdf',
      bytes: 1200,
    });
    expect(receiptsFor(receipts, 'p54')).toHaveLength(1);
  });

  it('raises price, anomaly, and budget alerts', () => {
    const alerts = collectAlerts(personal);
    expect(alerts.some(alert => alert.kind === 'price-change')).toBe(true);
    expect(alerts.some(alert => alert.kind === 'anomaly')).toBe(true);
    expect(alerts.some(alert => alert.kind === 'budget')).toBe(true);
  });
});

describe('money', () => {
  it('formats whole cents even when the axis math is fractional', () => {
    expect(formatMoney(2506656.00000000093)).toBe('$25,066.56');
    expect(formatMoney(-299)).toBe('-$2.99');
  });
});

describe('backup', () => {
  it('seals and opens a backup', async () => {
    const sealed = await sealBackup('{"ok":true}', 'sample-pass');
    await expect(openBackup(sealed, 'sample-pass')).resolves.toBe(
      '{"ok":true}',
    );
    await expect(openBackup(sealed, 'wrong')).rejects.toThrow();
  });
});
