import { createServer } from 'node:http';

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';

import { ActualAdapter } from './actualAdapter';
import {
  READ_TOOLS,
  readTool,
  requireEntity,
  SampleAdapter,
  WRITE_TOOLS,
} from './adapter';
import type { BooksAdapter } from './adapter';
import { audit } from './audit';
import { authorize, loadConfig } from './config';
import type { McpConfig, TokenConfig } from './config';

const entitySchema = z.enum(['personal', 'aaronvick']);

function createAdapter(config: McpConfig): BooksAdapter {
  return config.sample ? new SampleAdapter() : new ActualAdapter(config);
}

export function buildServer(config: McpConfig, token: TokenConfig): McpServer {
  const adapter = createAdapter(config);
  const server = new McpServer({ name: 'household-mcp', version: '0.1.0' });

  for (const name of READ_TOOLS) {
    server.tool(
      name,
      `${name} for one entity. Pass entity personal or aaronvick.`,
      {
        entity: entitySchema.optional(),
        text: z.string().optional(),
        tag: z.string().optional(),
        period: z.string().optional(),
        year: z.string().optional(),
        days: z.number().optional(),
        from: z.string().optional(),
        to: z.string().optional(),
        category: z.string().optional(),
        payee: z.string().optional(),
        purchase: z.number().optional(),
        cancelPayee: z.string().optional(),
        extraSavings: z.number().optional(),
        extraDebtPayment: z.number().optional(),
      },
      async args => {
        const result = await readTool(
          adapter,
          name,
          args as Record<string, unknown>,
        );
        return { content: [{ type: 'text', text: JSON.stringify(result) }] };
      },
    );
  }

  for (const name of WRITE_TOOLS) {
    server.tool(
      name,
      `${name}. Writes stay off unless the server config enables them.`,
      {
        entity: entitySchema,
        id: z.string().optional(),
        category: z.string().optional(),
        accountId: z.string().optional(),
        date: z.string().optional(),
        payee: z.string().optional(),
        amount: z.number().optional(),
        notes: z.string().optional(),
        direction: z.enum(['contribution', 'distribution']).optional(),
      },
      async args => {
        if (!config.writesEnabled || token.readOnly) {
          throw new Error('Writes are disabled for this server or token');
        }
        const entity = requireEntity(args.entity);
        let result: unknown;
        if (name === 'add_transaction' || name === 'record_owner_transfer') {
          result = await adapter.addTransaction(entity, {
            accountId: args.accountId ?? '',
            date: args.date ?? '',
            payee:
              args.payee ??
              (name === 'record_owner_transfer' ? 'Owner transfer' : ''),
            category:
              args.category ??
              (args.direction === 'contribution'
                ? 'Owner contribution'
                : args.direction === 'distribution'
                  ? 'Owner distribution'
                  : 'Uncategorized'),
            amount: args.amount ?? 0,
            notes: args.notes ?? '',
            tags: name === 'record_owner_transfer' ? ['owner-transfer'] : [],
          });
        } else if (name === 'categorize_transaction') {
          result = await adapter.categorize(
            entity,
            args.id ?? '',
            args.category ?? '',
          );
        } else if (name === 'import_transactions') {
          result = await adapter.addTransaction(entity, {
            accountId: args.accountId ?? '',
            date: args.date ?? '',
            payee: args.payee ?? '',
            category: args.category ?? 'Uncategorized',
            amount: args.amount ?? 0,
            notes: args.notes ?? '',
            tags: [],
            importedId: `${args.date}|${args.payee}|${args.amount}`,
          });
        } else if (name === 'create_schedule') {
          result = await adapter.createSchedule(entity, {
            name: args.payee ?? 'Schedule',
            payee: args.payee ?? '',
            amount: args.amount ?? 0,
            nextDate: args.date ?? '',
            cadence: 'monthly',
            kind: (args.amount ?? 0) >= 0 ? 'income' : 'bill',
          });
        } else {
          throw new Error('Unknown write tool');
        }
        audit(config.auditLog, { tool: name, entity, token: token.name, args });
        return { content: [{ type: 'text', text: JSON.stringify(result) }] };
      },
    );
  }

  return server;
}

export async function startStdio(config = loadConfig()): Promise<void> {
  const token = config.tokens[0];
  const server = buildServer(config, token);
  await server.connect(new StdioServerTransport());
}

export async function startHttp(config = loadConfig()): Promise<void> {
  const http = createServer(async (req, res) => {
    const token = authorize(config, req.headers.authorization);
    if (!token) {
      res.writeHead(401, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'Unauthorized' }));
      return;
    }
    const server = buildServer(config, token);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });
    await server.connect(transport);
    await transport.handleRequest(req, res);
  });
  await new Promise<void>(resolve => {
    http.listen(config.port, config.bind, () => resolve());
  });
}
