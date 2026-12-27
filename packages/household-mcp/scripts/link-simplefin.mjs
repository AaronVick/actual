import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import * as api from '@actual-app/api';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const dataRoot =
  process.env.AARON_FINANCE_DATA ??
  join(homedir(), 'Library/Application Support/AaronFinance');
const secretsDir =
  process.env.AARON_FINANCE_SECRETS ?? join(dataRoot, 'secrets');
const passwordFile =
  process.env.ACTUAL_PASSWORD_FILE ?? join(secretsDir, 'server-password');
const dataDir = process.env.ACTUAL_API_DATA_DIR ?? join(dataRoot, 'api-cache');
const serverURL = process.env.ACTUAL_SERVER_URL ?? 'http://127.0.0.1:5006';
const mapCandidates = [
  process.env.CONNECTIONS_MAP,
  join(dataRoot, 'connections-map.json'),
  join(scriptDir, '../../../docs/connections-map.json'),
].filter(Boolean);

if (!existsSync(passwordFile)) {
  console.error('Server password file is missing.');
  process.exit(1);
}

const mapPath = mapCandidates.find(path => existsSync(path));
if (!mapPath) {
  console.error('connections-map.json is missing.');
  process.exit(1);
}

const password = readFileSync(passwordFile, 'utf8').trim();
const connectionMap = JSON.parse(readFileSync(mapPath, 'utf8'));

const books = [
  { id: 'personal', name: 'Personal' },
  { id: 'aaronvick', name: 'AaronVick' },
];

function normalize(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9*]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function compact(value) {
  return normalize(value).replace(/[^a-z0-9]/g, '');
}

function isDifferentInstitution(orgName) {
  const wanted = normalize(orgName);
  if (
    wanted.includes('credit union') ||
    wanted.includes('gold card') ||
    wanted.includes('robinhood banking')
  ) {
    return true;
  }
  return (
    wanted.includes('fidelity') && !wanted.includes('fidelity investments')
  );
}

function matchesBook(orgName, institutions) {
  if (!orgName || isDifferentInstitution(orgName)) {
    return false;
  }
  const orgCompact = compact(orgName);
  const orgNormalized = normalize(orgName);
  return institutions.some(institution => {
    const mappedCompact = compact(institution);
    const mappedNormalized = normalize(institution);
    if (!mappedCompact) {
      return false;
    }
    return (
      orgCompact.includes(mappedCompact) ||
      mappedCompact.includes(orgCompact) ||
      orgNormalized.includes(mappedNormalized) ||
      mappedNormalized.includes(orgNormalized)
    );
  });
}

function offBudgetFor(name, orgName) {
  const account = String(name ?? '').toLowerCase();
  const institution = String(orgName ?? '').toLowerCase();
  if (/\b(checking|savings|credit|card|visa|mastercard|amex)\b/.test(account)) {
    return false;
  }
  if (
    /\b(brokerage|investment|investments|401k|ira|roth|insurance|life|policy|annuity)\b/.test(
      account,
    )
  ) {
    return true;
  }
  return /e\s*\*?\s*trade|etrade|acorns|robinhood|fidelity|northwestern/.test(
    institution,
  );
}

function last4(account) {
  const digits = String(account.name ?? '').replace(/\D/g, '');
  if (digits.length >= 4) {
    return digits.slice(-4);
  }
  return 'none';
}

function describe(account) {
  const org = account.org?.name ?? 'Unknown institution';
  return `${account.name ?? 'Unnamed account'} (${org}, last-4 ${last4(account)})`;
}

function failed(result) {
  return Boolean(result && typeof result === 'object' && result.error);
}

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

async function fetchSimpleFinAccounts(token, fileId) {
  const response = await fetch(`${serverURL}/simplefin/accounts`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-actual-token': token,
      'x-actual-file-id': fileId,
    },
    body: '{}',
  });
  const body = await response.json().catch(() => null);
  const data = body?.data;
  if (
    !response.ok ||
    body?.status !== 'ok' ||
    data?.error_code ||
    data?.error_type ||
    !Array.isArray(data?.accounts)
  ) {
    throw new Error('Could not read SimpleFIN accounts for that budget.');
  }
  return data.accounts;
}

async function localAccounts() {
  const result = await api.aqlQuery(
    api
      .q('accounts')
      .filter({ tombstone: false })
      .select(['id', 'name', 'account_id', 'closed']),
  );
  return result?.data ?? [];
}

mkdirSync(dataDir, { recursive: true });

let session;
let files;
try {
  session = await login();
  files = await listFiles(session);
} catch {
  console.error('Could not sign in to the local Actual server.');
  process.exit(1);
}

const lib = await api.init({
  serverURL,
  password,
  dataDir,
});

try {
  for (const book of books) {
    const institutions = connectionMap[book.id] ?? [];
    const file = files.find(
      item => (item.name ?? '').toLowerCase() === book.name.toLowerCase(),
    );
    if (!file?.fileId) {
      console.log(`${book.name} budget file is not on the server yet.`);
      continue;
    }

    let remoteAccounts;
    try {
      remoteAccounts = await fetchSimpleFinAccounts(session, file.fileId);
    } catch {
      console.log(`Could not read SimpleFIN accounts for ${book.name}.`);
      continue;
    }

    const budgets = await api.getBudgets();
    const budget = budgets.find(
      item =>
        item.cloudFileId === file.fileId ||
        (item.name ?? '').toLowerCase() === book.name.toLowerCase(),
    );
    if (!budget) {
      console.log(`${book.name} budget is not available to link yet.`);
      continue;
    }
    const syncId = budget.groupId ?? file.groupId;
    if (!syncId) {
      console.log(`${book.name} budget has no sync id yet.`);
      continue;
    }
    await api.downloadBudget(syncId);

    let accounts = await localAccounts();
    const linkedIds = new Set(
      accounts
        .map(account => account.account_id)
        .filter(accountId => Boolean(accountId)),
    );

    const unmatched = [];
    const syncedIds = [];

    for (const account of remoteAccounts) {
      const orgName = account.org?.name ?? '';
      if (!matchesBook(orgName, institutions)) {
        unmatched.push({
          name: account.name ?? 'Unnamed account',
          org: orgName || 'Unknown institution',
        });
        continue;
      }

      if (linkedIds.has(account.id)) {
        console.log(`Already linked ${describe(account)} on ${book.name}.`);
        const local = accounts.find(item => item.account_id === account.id);
        if (local?.id) {
          syncedIds.push(local.id);
        }
        continue;
      }

      const sameName = accounts.filter(
        item =>
          !item.account_id &&
          !item.closed &&
          (item.name ?? '').toLowerCase() ===
            String(account.name ?? '').toLowerCase(),
      );
      const offBudget = offBudgetFor(account.name ?? '', orgName);
      const externalAccount = {
        account_id: account.id,
        name: account.name,
        institution: orgName,
        orgDomain: account.org?.domain,
        orgId: account.org?.id,
        balance: account.balance,
      };

      let linked;
      try {
        linked = await lib.send('simplefin-accounts-link', {
          externalAccount,
          upgradingId: sameName.length === 1 ? sameName[0].id : undefined,
          offBudget,
        });
      } catch {
        linked = { error: true };
      }
      if (failed(linked)) {
        console.log(`Could not link ${describe(account)} on ${book.name}.`);
        continue;
      }

      linkedIds.add(account.id);
      console.log(
        `Linked ${describe(account)} on ${book.name} as ${
          offBudget ? 'off budget' : 'on budget'
        }.`,
      );

      accounts = await localAccounts();
      const local = accounts.find(item => item.account_id === account.id);
      if (local?.id) {
        syncedIds.push(local.id);
      }
    }

    if (syncedIds.length > 0) {
      try {
        const syncResult = await lib.send('simplefin-batch-sync', {
          ids: syncedIds,
        });
        const rows = Array.isArray(syncResult) ? syncResult : [];
        const syncFailed =
          failed(syncResult) || rows.some(item => item?.res?.errors?.length);
        for (const row of rows) {
          const local = accounts.find(item => item.id === row.accountId);
          const name = local?.name ?? 'Account';
          const added = row?.res?.newTransactions?.length ?? 0;
          const updated = row?.res?.matchedTransactions?.length ?? 0;
          const ignored = row?.res?.ignoredCount ?? 0;
          console.log(
            `Synced ${name} on ${book.name}: added ${added}, updated ${updated}, ignored ${ignored}.`,
          );
        }
        if (syncFailed) {
          console.log(`Bank sync did not finish for ${book.name}.`);
        } else {
          console.log(`Ran the first bank sync for ${book.name}.`);
        }
      } catch {
        console.log(`Bank sync did not finish for ${book.name}.`);
      }
    }

    if (unmatched.length > 0) {
      console.log(
        `SimpleFIN accounts not linked to ${book.name} (name / institution):`,
      );
      for (const account of unmatched) {
        console.log(`  ${account.name} / ${account.org}`);
      }
    } else {
      console.log(`No unmatched SimpleFIN accounts for ${book.name}.`);
    }
  }
} finally {
  await api.shutdown();
}
