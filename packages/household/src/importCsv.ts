import type { Transaction } from './types';

export type ImportRow = {
  date: string;
  payee: string;
  amount: number;
  category?: string;
};

export function parseCsv(text: string): ImportRow[] {
  const lines = text
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];
  const start = /date/i.test(lines[0]) ? 1 : 0;
  return lines.slice(start).map(line => {
    const [date, payee, amount, category] = splitCsv(line);
    return {
      date,
      payee,
      amount: Math.round(Number(amount) * 100),
      category: category || undefined,
    };
  });
}

function splitCsv(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      quoted = !quoted;
      continue;
    }
    if (char === ',' && !quoted) {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += char;
  }
  cells.push(current.trim());
  return cells;
}

export function fingerprint(row: {
  date: string;
  payee: string;
  amount: number;
}): string {
  return `${row.date}|${row.payee.trim().toLowerCase()}|${row.amount}`;
}

export function dedupeImport(
  existing: Transaction[],
  incoming: ImportRow[],
  accountId: string,
): { accepted: Transaction[]; skipped: ImportRow[] } {
  const seen = new Set(existing.map(transaction => fingerprint(transaction)));
  const accepted: Transaction[] = [];
  const skipped: ImportRow[] = [];
  incoming.forEach((row, index) => {
    const key = fingerprint(row);
    if (seen.has(key)) {
      skipped.push(row);
      return;
    }
    seen.add(key);
    accepted.push({
      id: `import-${index}-${key}`,
      accountId,
      date: row.date,
      payee: row.payee,
      category: row.category ?? 'Uncategorized',
      amount: row.amount,
      notes: '',
      tags: [],
      importedId: key,
    });
  });
  return { accepted, skipped };
}
