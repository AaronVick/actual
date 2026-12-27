# MCP server

The MCP server sits beside Actual on the Mac. It reads and, when allowed, writes through `@actual-app/api`. It does not open the SQLite files directly.

Every tool takes `entity`: `personal` or `aaronvick`. The two books stay separate. Combined net worth is a read-only sum.

`list_accounts`, `query_transactions`, `net_worth`, and `investments` are read-only. They include synced balances, including brokerage and policy accounts that arrive with a balance and no transactions.

## Run

Sample books, stdio (Cursor or Claude Desktop on the same machine):

```bash
HOUSEHOLD_MCP_SAMPLE=1 yarn workspace @actual-app/household-mcp start
```

Streamable HTTP on localhost:

```bash
HOUSEHOLD_MCP_SAMPLE=1 HOUSEHOLD_MCP_TRANSPORT=http yarn workspace @actual-app/household-mcp start
```

Default URL: `http://127.0.0.1:8765`. The Mac setup writes the real bearer tokens to the local MCP config and does not print them.

The server binds to `127.0.0.1`. Tailscale Serve publishes that port on the tailnet. The server refuses `0.0.0.0` and `::`.

## Config

Pass a JSON path as the first argument, or set `HOUSEHOLD_MCP_CONFIG`.

```json
{
  "bind": "127.0.0.1",
  "port": 8765,
  "writesEnabled": false,
  "auditLog": "./household-mcp-audit.log",
  "sample": false,
  "serverURL": "http://127.0.0.1:5006",
  "password": "stored-in-the-local-config-only",
  "dataDir": "/Users/aaron/Library/Application Support/AaronFinance/mcp-cache",
  "tokens": [
    {
      "name": "cursor",
      "token": "stored-in-the-local-config-only",
      "readOnly": true
    }
  ],
  "entities": {
    "personal": "Personal",
    "aaronvick": "AaronVick"
  }
}
```

Writes stay off unless `writesEnabled` is true and the token is not read-only. Every write is appended to the audit log. The config file is chmod 600.

## Tools

Read: `list_accounts`, `query_transactions`, `budget_vs_actual`, `profit_and_loss` (AaronVick), `cash_flow`, `cash_flow_forecast`, `upcoming_bills`, `subscriptions`, `alerts`, `net_worth`, `combined_net_worth`, `goals`, `investments`, `tax_report`, `accountant_csv`, `what_if`, `search`.

Write: `add_transaction`, `import_transactions`, `categorize_transaction`, `create_schedule`, `record_owner_transfer`.

## Clients

Cursor, `.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "household": {
      "command": "yarn",
      "args": ["workspace", "@actual-app/household-mcp", "start"],
      "cwd": "/Users/aaron/actual",
      "env": {
        "HOUSEHOLD_MCP_SAMPLE": "0",
        "HOUSEHOLD_MCP_CONFIG": "/Users/aaron/Library/Application Support/AaronFinance/secrets/mcp-config.json"
      }
    }
  }
}
```

Claude Desktop uses the same command form in `claude_desktop_config.json`.

A generic HTTP client posts to the streamable HTTP URL with the bearer token. Remote clients use the tailnet HTTPS URL from Tailscale Serve, plus the bearer token. A sample ACL that limits which devices can reach the MCP port is in [tailscale-acl.sample.hujson](tailscale-acl.sample.hujson).

A later agent machine joins the tailnet with a tagged ephemeral auth key whose ACL allows only the MCP port. Tailscale login for Aaron's own devices stays a manual sign-in.
