import { chmodSync, readFileSync, writeFileSync } from 'node:fs';

import * as api from '@actual-app/api';

const tokenFile = process.env.MERCURY_TOKEN_FILE;
const outFile = process.env.MERCURY_BALANCES_FILE;
const passwordFile = process.env.ACTUAL_PASSWORD_FILE;
const serverURL = process.env.ACTUAL_SERVER_URL ?? 'http://127.0.0.1:5006';
const dataDir = process.env.ACTUAL_API_DATA_DIR;

if (!tokenFile || !outFile) {
  console.error('Mercury token file and output path are required.');
  process.exit(1);
}

chmodSync(tokenFile, 0o600);
const token = readFileSync(tokenFile, 'utf8').trim();
const response = await fetch('https://api.mercury.com/api/v1/accounts', {
  headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
});
if (!response.ok) {
  console.error('Mercury read-only request failed.');
  process.exit(1);
}
const body = await response.json();
const accounts = (body.accounts ?? []).map(account => ({
  id: account.id,
  name: account.name,
  balance: Math.round(
    Number(account.currentBalance ?? account.availableBalance ?? 0) * 100,
  ),
}));
writeFileSync(
  outFile,
  `${JSON.stringify({ entity: 'aaronvick', accounts }, null, 2)}\n`,
  {
    mode: 0o600,
  },
);
chmodSync(outFile, 0o600);
console.log(`Wrote ${accounts.length} Mercury balances for AaronVick.`);

if (!passwordFile) {
  process.exit(0);
}

const password = readFileSync(passwordFile, 'utf8').trim();
await api.init({
  serverURL,
  password,
  ...(dataDir ? { dataDir } : {}),
});
const budgets = await api.getBudgets();
const budget = budgets.find(
  item => (item.name ?? '').toLowerCase() === 'aaronvick',
);
if (!budget) {
  console.error('AaronVick budget is not on the server yet.');
  await api.shutdown();
  process.exit(1);
}
const syncId = budget.groupId;
if (!syncId) {
  console.error('AaronVick budget has no sync id yet.');
  await api.shutdown();
  process.exit(1);
}
await api.downloadBudget(syncId);
const existing = await api.getAccounts();
let created = 0;
for (const account of accounts) {
  const already = existing.some(
    item => item.name.toLowerCase() === account.name.toLowerCase(),
  );
  if (already) continue;
  await api.createAccount(
    { name: account.name, offbudget: false },
    account.balance,
  );
  created += 1;
}
await api.shutdown();
console.log(`Added ${created} Mercury accounts to AaronVick.`);
