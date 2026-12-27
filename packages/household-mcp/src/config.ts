import { readFileSync } from 'node:fs';

export type TokenConfig = {
  name: string;
  token: string;
  readOnly: boolean;
};

export type McpConfig = {
  bind: string;
  port: number;
  writesEnabled: boolean;
  auditLog: string;
  sample: boolean;
  tokens: TokenConfig[];
  serverURL?: string;
  password?: string;
  dataDir?: string;
  entities: {
    personal: string;
    aaronvick: string;
  };
};

const BLOCKED_BINDS = new Set(['0.0.0.0', '::', '[::]']);

export function assertSafeBind(bind: string): void {
  if (BLOCKED_BINDS.has(bind)) {
    throw new Error(
      `Refusing to bind ${bind}. Use localhost or a specific LAN address.`,
    );
  }
}

export function loadConfig(path?: string): McpConfig {
  const file = path ?? process.env.HOUSEHOLD_MCP_CONFIG;
  const parsed = file
    ? (JSON.parse(readFileSync(file, 'utf8')) as Partial<McpConfig>)
    : {};
  const config: McpConfig = {
    bind: parsed.bind ?? process.env.HOUSEHOLD_MCP_BIND ?? '127.0.0.1',
    port: parsed.port ?? Number(process.env.HOUSEHOLD_MCP_PORT ?? 8765),
    writesEnabled:
      parsed.writesEnabled ?? process.env.HOUSEHOLD_MCP_WRITES === '1',
    auditLog:
      parsed.auditLog ??
      process.env.HOUSEHOLD_MCP_AUDIT ??
      './household-mcp-audit.log',
    sample: parsed.sample ?? process.env.HOUSEHOLD_MCP_SAMPLE !== '0',
    tokens: parsed.tokens ?? [
      {
        name: 'local',
        token: process.env.HOUSEHOLD_MCP_TOKEN ?? 'dev-read-token',
        readOnly: true,
      },
    ],
    serverURL: parsed.serverURL ?? process.env.ACTUAL_SERVER_URL,
    password: parsed.password ?? process.env.ACTUAL_PASSWORD,
    dataDir: parsed.dataDir ?? process.env.ACTUAL_DATA_DIR,
    entities: parsed.entities ?? {
      personal: process.env.HOUSEHOLD_PERSONAL_BUDGET ?? 'Personal',
      aaronvick: process.env.HOUSEHOLD_AARONVICK_BUDGET ?? 'AaronVick',
    },
  };
  assertSafeBind(config.bind);
  return config;
}

export function authorize(
  config: McpConfig,
  header: string | undefined,
): TokenConfig | null {
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length);
  return config.tokens.find(item => item.token === token) ?? null;
}
