import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

import * as api from '@actual-app/api';
import { accountBelongsToBook } from '@actual-app/household';

const serverURL = process.env.ACTUAL_SERVER_URL ?? 'http://127.0.0.1:5006';
const passwordFile = process.env.ACTUAL_PASSWORD_FILE;
const secretsDir = process.env.AARON_FINANCE_SECRETS;
const dataDir = process.env.ACTUAL_API_DATA_DIR;

if (!passwordFile || !secretsDir) {
  console.error('Password file and secrets directory are required.');
  process.exit(1);
}

const password = readFileSync(passwordFile, 'utf8').trim();

async function login() {
  const response = await fetch(`${serverURL}/account/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password, loginMethod: 'password' }),
  });
  const body = await response.json();
  if (body?.status !== 'ok' || !body?.data?.token) {
    throw new Error('Could not sign in to the local Actual server.');
  }
  return body.data.token;
}

async function listFiles(token) {
  const response = await fetch(`${serverURL}/sync/list-user-files`, {
    headers: { 'x-actual-token': token },
  });
  const body = await response.json();
  return body?.data ?? [];
}

async function storeSecret(token, fileId, name, value) {
  const response = await fetch(`${serverURL}/secret`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-actual-token': token,
      'x-actual-file-id': fileId,
    },
    body: JSON.stringify({ name, value }),
  });
  if (!response.ok) {
    throw new Error('Could not store the SimpleFIN secret for that budget.');
  }
}

async function storeToken(token, fileId, setupToken) {
  await storeSecret(token, fileId, 'simplefin_token', setupToken);
  await storeSecret(token, fileId, 'simplefin_accessKey', null);
}

function externalAccounts(results) {
  return (results.accounts ?? []).map(account => ({
    account_id: account.id,
    name: account.name,
    institution: account.org?.name ?? '',
    orgDomain: account.org?.domain,
    orgId: account.org?.id,
    balance: account.balance,
  }));
}

async function linkBookAccounts(lib, entityId, entityName) {
  const results = await lib.send('simplefin-accounts');
  if (results?.error_code || results?.error) {
    console.log(
      `Could not read SimpleFIN accounts for ${entityName}. The token is stored.`,
    );
    return;
  }

  const existing = await api.getAccounts();
  const existingNames = new Set(
    existing.map(account => account.name.toLowerCase()),
  );
  let linked = 0;
  let skipped = 0;

  for (const externalAccount of externalAccounts(results)) {
    const belongs = accountBelongsToBook(
      entityId,
      externalAccount.institution,
      externalAccount.name,
    );
    if (!belongs) {
      skipped += 1;
      continue;
    }
    if (existingNames.has(externalAccount.name.toLowerCase())) {
      continue;
    }
    await lib.send('simplefin-accounts-link', { externalAccount });
    existingNames.add(externalAccount.name.toLowerCase());
    linked += 1;
  }

  console.log(
    `Linked ${linked} ${entityName} accounts. Left ${skipped} accounts for the other book.`,
  );
}

const entities = [
  { id: 'personal', name: 'Personal', file: 'simplefin-personal.token' },
  { id: 'aaronvick', name: 'AaronVick', file: 'simplefin-aaronvick.token' },
];

const token = await login();
const files = await listFiles(token);

if (dataDir) {
  mkdirSync(dataDir, { recursive: true });
}

const lib = await api.init({
  serverURL,
  password,
  ...(dataDir ? { dataDir } : {}),
});

for (const entity of entities) {
  const tokenPath = join(secretsDir, entity.file);
  if (!existsSync(tokenPath)) {
    console.log(`No SimpleFIN setup token file for ${entity.name} yet.`);
    continue;
  }
  chmodSync(tokenPath, 0o600);
  const setupToken = readFileSync(tokenPath, 'utf8').trim();
  const budget = files.find(
    file => (file.name ?? '').toLowerCase() === entity.name.toLowerCase(),
  );
  if (!budget?.fileId) {
    console.log(`${entity.name} budget file is not on the server yet.`);
    continue;
  }
  await storeToken(token, budget.fileId, setupToken);
  const marker = join(
    secretsDir,
    `simplefin-${entity.name.toLowerCase()}.stored`,
  );
  writeFileSync(marker, 'stored\n', { mode: 0o600 });
  chmodSync(marker, 0o600);
  console.log(`Stored the ${entity.name} SimpleFIN token on that budget only.`);

  const budgets = await api.getBudgets();
  const match = budgets.find(
    item =>
      item.cloudFileId === budget.fileId ||
      (item.name ?? '').toLowerCase() === entity.name.toLowerCase(),
  );
  if (!match) {
    console.log(`${entity.name} budget is not available to link yet.`);
    continue;
  }
  await api.downloadBudget(match.cloudFileId ?? match.id);
  try {
    await linkBookAccounts(lib, entity.id, entity.name);
  } catch {
    console.log(
      `Could not link ${entity.name} SimpleFIN accounts. The token is stored.`,
    );
  }
}

await api.shutdown();
