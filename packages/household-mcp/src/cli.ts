import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let apiPath = '';
try {
  apiPath = require.resolve('@actual-app/api');
} catch {
  console.error('The Actual API bundle is missing. Run yarn build:api.');
  process.exit(1);
}
if (apiPath.endsWith('.ts')) {
  console.error(
    'household-mcp loaded Actual API source, which cannot run in plain Node. Run yarn build:api and start without the development condition.',
  );
  process.exit(1);
}
try {
  require('@actual-app/api');
} catch {
  console.error(
    'The Actual API bundle failed to load. Run yarn build:api from the repo root.',
  );
  process.exit(1);
}

const { loadConfig } = await import('./config');
const { startHttp, startStdio } = await import('./server');

const config = loadConfig(process.argv[2]);
const mode = process.env.HOUSEHOLD_MCP_TRANSPORT ?? 'stdio';

if (mode === 'http') {
  await startHttp(config);
  console.error(
    `household-mcp listening on http://${config.bind}:${config.port}`,
  );
} else {
  await startStdio(config);
}
