import { loadConfig } from './config';
import { startHttp, startStdio } from './server';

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
