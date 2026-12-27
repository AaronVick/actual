import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { readTool, SampleAdapter } from './adapter';
import { audit } from './audit';
import { assertSafeBind, authorize, loadConfig } from './config';

describe('mcp config', () => {
  it('refuses a public bind', () => {
    expect(() => assertSafeBind('0.0.0.0')).toThrow(/Refusing/);
    expect(() => assertSafeBind('127.0.0.1')).not.toThrow();
  });

  it('accepts a bearer token and defaults writes off', () => {
    const config = loadConfig();
    expect(config.writesEnabled).toBe(false);
    expect(authorize(config, 'Bearer dev-read-token')?.readOnly).toBe(true);
    expect(authorize(config, 'Bearer nope')).toBeNull();
  });
});

describe('mcp tools on sample books', () => {
  const adapter = new SampleAdapter();

  it('keeps entities separate', async () => {
    const personal = (await readTool(adapter, 'list_accounts', {
      entity: 'personal',
    })) as { name: string }[];
    const business = (await readTool(adapter, 'list_accounts', {
      entity: 'aaronvick',
    })) as { name: string }[];
    expect(personal.some(account => account.name === 'Checking')).toBe(true);
    expect(business.some(account => account.name === 'Operating account')).toBe(
      true,
    );
    expect(business.some(account => account.name === 'Checking')).toBe(false);
  });

  it('returns forecast, subscriptions, tax, and what-if', async () => {
    const forecast = (await readTool(adapter, 'cash_flow_forecast', {
      entity: 'personal',
      days: 14,
    })) as unknown[];
    expect(forecast).toHaveLength(14);
    const subscriptions = (await readTool(adapter, 'subscriptions', {
      entity: 'personal',
    })) as { payee: string }[];
    expect(subscriptions.some(item => item.payee === 'Netflix')).toBe(true);
    const tax = (await readTool(adapter, 'tax_report', {
      entity: 'aaronvick',
      year: '2026',
    })) as { deductible: number };
    expect(tax.deductible).toBeGreaterThan(0);
    const scenario = (await readTool(adapter, 'what_if', {
      entity: 'personal',
      purchase: 25000,
    })) as { delta: number };
    expect(scenario.delta).toBeLessThan(0);
  });

  it('returns investment performance with the holdings', async () => {
    const result = (await readTool(adapter, 'investments', {
      entity: 'personal',
    })) as { performance: { value: number; gain: number } };
    expect(result.performance.value).toBeGreaterThan(0);
    expect(result.performance.gain).not.toBe(0);
  });

  it('creates a schedule on the sample book', async () => {
    const created = await adapter.createSchedule('personal', {
      name: 'Sample gym',
      payee: 'Sample gym',
      amount: -4500,
      nextDate: '2027-01-20',
      cadence: 'monthly',
      kind: 'bill',
    });
    const books = await adapter.books('personal');
    expect(books.schedules.some(item => item.id === created.id)).toBe(true);
  });

  it('rejects a P&L request for the personal book', async () => {
    await expect(
      readTool(adapter, 'profit_and_loss', {
        entity: 'personal',
        period: '2026-12',
      }),
    ).rejects.toThrow(/aaronvick/);
  });

  it('writes only through the adapter and can be audited', async () => {
    const created = await adapter.addTransaction('personal', {
      accountId: 'checking',
      date: '2026-12-27',
      payee: 'Sample Cafe',
      category: 'Dining',
      amount: -1200,
      notes: '',
      tags: [],
    });
    const rows = (await readTool(adapter, 'query_transactions', {
      entity: 'personal',
      text: 'Sample Cafe',
    })) as { id: string }[];
    expect(rows.some(row => row.id === created.id)).toBe(true);

    const dir = mkdtempSync(join(tmpdir(), 'mcp-audit-'));
    const log = join(dir, 'audit.log');
    audit(log, { tool: 'add_transaction', entity: 'personal' });
    expect(readFileSync(log, 'utf8')).toContain('add_transaction');
  });
});
