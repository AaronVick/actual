import { holdingValue } from './investments';
import type { Account, Books, Holding } from './types';

function splitCsvLine(line: string): string[] {
  return line.split(',').map(cell => cell.trim().replace(/^"|"$/g, ''));
}

export function parseHoldingsCsv(text: string): Holding[] {
  const lines = text
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const header = splitCsvLine(lines[0]).map(cell => cell.toLowerCase());
  const index = (name: string) => header.indexOf(name);

  return lines.slice(1).flatMap(line => {
    const cells = splitCsvLine(line);
    const symbol = cells[index('symbol')] || cells[index('name')] || '';
    const name = cells[index('name')] || symbol;
    const shares = Number(cells[index('shares')] || '1');
    const priceRaw = cells[index('price')] || cells[index('value')] || '0';
    const price = Math.round(
      Number(priceRaw) * (index('price') >= 0 ? 100 : 1),
    );
    const value =
      index('value') >= 0
        ? Math.round(Number(cells[index('value')]) * 100)
        : Math.round(shares * price);
    if (!name || !Number.isFinite(value)) return [];
    const unitPrice = shares === 0 ? value : Math.round(value / shares);
    return [
      {
        symbol,
        name,
        shares: Number.isFinite(shares) && shares !== 0 ? shares : 1,
        price: index('price') >= 0 ? price : unitPrice,
        costBasis: value,
        assetClass: cells[index('assetclass')] || 'Account',
      },
    ];
  });
}

export function applyHoldings(books: Books, holdings: Holding[]): Books {
  const known = new Set(
    books.accounts.map(account => account.name.trim().toLowerCase()),
  );
  const accounts: Account[] = [...books.accounts];
  const nextHoldings = [...books.holdings];

  for (const holding of holdings) {
    const key = holding.name.trim().toLowerCase();
    if (!key || known.has(key)) continue;
    known.add(key);
    const balance = holdingValue(holding);
    accounts.push({
      id: `holding-${holding.symbol || holding.name}`,
      name: holding.name,
      kind: 'investment',
      balance,
      offBudget: true,
    });
    nextHoldings.push(holding);
  }

  return {
    ...books,
    accounts,
    holdings: nextHoldings,
    netWorthHistory:
      books.netWorthHistory.length === 0
        ? books.netWorthHistory
        : books.netWorthHistory.map((point, index, history) =>
            index === history.length - 1
              ? {
                  ...point,
                  value: accounts.reduce(
                    (total, account) => total + account.balance,
                    0,
                  ),
                }
              : point,
          ),
  };
}
