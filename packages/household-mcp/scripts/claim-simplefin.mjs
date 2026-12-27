import {
  chmodSync,
  existsSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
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

async function secretExists(token, fileId, name) {
  const response = await fetch(`${serverURL}/secret/${name}`, {
    headers: {
      'x-actual-token': token,
      'x-actual-file-id': fileId,
    },
  });
  return response.status === 204;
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

function tokenIsNewerThanMarker(tokenPath, markerPath) {
  if (!existsSync(markerPath)) {
    return true;
  }
  return statSync(tokenPath).mtimeMs > statSync(markerPath).mtimeMs;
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

  const marker = join(
    secretsDir,
    `simplefin-${entity.name.toLowerCase()}.stored`,
  );
  const hasAccessKey = await secretExists(
    token,
    budget.fileId,
    'simplefin_accessKey',
  );
  const newerToken = tokenIsNewerThanMarker(tokenPath, marker);

  if (hasAccessKey && !newerToken) {
    console.log(
      `${entity.name} SimpleFIN access key is already stored. Leaving it in place.`,
    );
    continue;
  }
  if (existsSync(marker) && !newerToken && !hasAccessKey) {
    console.log(
      `${entity.name} SimpleFIN access key is missing. Storing the setup token again.`,
    );
  }

  await storeSecret(token, budget.fileId, 'simplefin_token', setupToken);
  writeFileSync(marker, 'stored\n', { mode: 0o600 });
  chmodSync(marker, 0o600);
  console.log(`Stored the ${entity.name} SimpleFIN token on that budget only.`);
}
