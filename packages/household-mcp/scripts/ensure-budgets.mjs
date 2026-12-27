import { mkdirSync, readFileSync } from 'node:fs';

import * as api from '@actual-app/api';

const serverURL = process.env.ACTUAL_SERVER_URL ?? 'http://127.0.0.1:5006';
const passwordFile = process.env.ACTUAL_PASSWORD_FILE;
const dataDir = process.env.ACTUAL_API_DATA_DIR;
const password = passwordFile
  ? readFileSync(passwordFile, 'utf8').trim()
  : process.env.ACTUAL_PASSWORD;

if (!password) {
  console.error('Server password file is missing.');
  process.exit(1);
}

if (dataDir) {
  mkdirSync(dataDir, { recursive: true });
}

const lib = await api.init({
  serverURL,
  password,
  ...(dataDir ? { dataDir } : {}),
});

const wanted = ['Personal', 'AaronVick'];
const budgets = await api.getBudgets();

for (const name of wanted) {
  const exists = budgets.some(
    budget => (budget.name ?? '').toLowerCase() === name.toLowerCase(),
  );
  if (exists) {
    console.log(`${name} already exists.`);
    continue;
  }
  const created = await lib.send('create-budget', { budgetName: name });
  if (created?.error) {
    console.error(`Could not create ${name}: ${created.error}`);
    process.exit(1);
  }
  console.log(`Created ${name}.`);
}

await api.shutdown();
