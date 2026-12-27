import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const serverURL = process.env.ACTUAL_SERVER_URL ?? 'http://127.0.0.1:5006';
const passwordFile = process.env.ACTUAL_PASSWORD_FILE;
const secretsDir = process.env.AARON_FINANCE_SECRETS;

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

const entities = [
  { name: 'Personal', file: 'simplefin-personal.token' },
  { name: 'AaronVick', file: 'simplefin-aaronvick.token' },
];

let token;
let files;
try {
  token = await login();
  files = await listFiles(token);
} catch {
  console.error('Could not sign in to the local Actual server.');
  process.exit(1);
}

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
}
