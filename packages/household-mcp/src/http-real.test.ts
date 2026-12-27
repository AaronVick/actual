import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../../..', import.meta.url));

function readSseJson(body: string): unknown {
  const line = body.split('\n').find(item => item.startsWith('data: '));
  if (!line) {
    throw new Error(`MCP response was not an event stream: ${body}`);
  }
  return JSON.parse(line.slice('data: '.length));
}

async function waitForListen(child: ReturnType<typeof spawn>, port: number) {
  const started = Date.now();
  let stderr = '';
  child.stderr?.on('data', chunk => {
    stderr += String(chunk);
  });
  while (Date.now() - started < 20_000) {
    if (stderr.includes(`listening on http://127.0.0.1:${port}`)) {
      return;
    }
    if (child.exitCode != null) {
      throw new Error(`MCP server exited before listening: ${stderr}`);
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(`MCP server did not start: ${stderr}`);
}

describe('mcp http transport in real-file mode', () => {
  it('starts with HOUSEHOLD_MCP_SAMPLE=0 and answers an authorized request', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mcp-real-'));
    const dataDir = join(dir, 'data');
    mkdirSync(dataDir, { recursive: true });
    const seeded = spawnSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        `import * as api from '@actual-app/api';
         const lib = await api.init({ dataDir: process.argv[1] });
         await lib.send('create-budget', { budgetName: 'Personal' });
         await api.createAccount({ name: 'Regions Checking' }, 12.34);
         await api.shutdown();`,
        dataDir,
      ],
      { cwd: repoRoot, encoding: 'utf8' },
    );
    if (seeded.status !== 0) {
      throw new Error(`Could not create the real budget: ${seeded.stderr}`);
    }

    const port = 18000 + Math.floor(Math.random() * 1000);
    const token = 'real-mode-read-token';
    const configPath = join(dir, 'mcp-config.json');
    writeFileSync(
      configPath,
      JSON.stringify({
        bind: '127.0.0.1',
        port,
        writesEnabled: false,
        auditLog: join(dir, 'audit.log'),
        sample: false,
        dataDir,
        tokens: [{ name: 'read', token, readOnly: true }],
        entities: { personal: 'Personal', aaronvick: 'AaronVick' },
      }),
    );

    const child = spawn(
      'yarn',
      ['workspace', '@actual-app/household-mcp', 'start', configPath],
      {
        cwd: repoRoot,
        env: {
          ...process.env,
          HOUSEHOLD_MCP_TRANSPORT: 'http',
          HOUSEHOLD_MCP_SAMPLE: '0',
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );

    try {
      await waitForListen(child, port);

      const unauthorized = await fetch(`http://127.0.0.1:${port}/`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      });
      expect(unauthorized.status).toBe(401);

      const initialized = await fetch(`http://127.0.0.1:${port}/`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: {
            protocolVersion: '2024-11-05',
            capabilities: {},
            clientInfo: { name: 'household-mcp-test', version: '0' },
          },
        }),
      });
      expect(initialized.status).toBe(200);
      const initializedBody = readSseJson(await initialized.text()) as {
        result?: { serverInfo?: { name?: string } };
      };
      expect(initializedBody.result?.serverInfo?.name).toBe('household-mcp');

      const listed = await fetch(`http://127.0.0.1:${port}/`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 2,
          method: 'tools/call',
          params: {
            name: 'list_accounts',
            arguments: { entity: 'personal' },
          },
        }),
      });
      expect(listed.status).toBe(200);
      const listedBody = readSseJson(await listed.text()) as {
        result?: { isError?: boolean; content?: { text?: string }[] };
      };
      expect(listedBody.result?.isError).not.toBe(true);
      const accounts = JSON.parse(
        listedBody.result?.content?.[0]?.text ?? '[]',
      ) as { name: string }[];
      expect(
        accounts.some(account => account.name === 'Regions Checking'),
      ).toBe(true);
      expect(accounts.some(account => account.name === 'Checking')).toBe(false);
    } finally {
      child.kill('SIGTERM');
      await new Promise(resolve => child.once('exit', resolve));
    }
  }, 30_000);
});
