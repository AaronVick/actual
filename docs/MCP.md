# Household MCP server

The MCP server sits beside Actual on the Mac. It reads and, when allowed, writes through `@actual-app/api`. It does not open the SQLite files directly.

Every tool takes `entity`: `personal` or `aaronvick`. The two books stay separate. Combined net worth is a read-only sum.

## Run

Sample books, stdio (Cursor or Claude Desktop on the same machine):

```bash
HOUSEHOLD_MCP_SAMPLE=1 yarn workspace @actual-app/household-mcp start
```

Streamable HTTP on localhost:

```bash
HOUSEHOLD_MCP_SAMPLE=1 HOUSEHOLD_MCP_TRANSPORT=http yarn workspace @actual-app/household-mcp start
```

Default URL: `http://127.0.0.1:8765`. Send `Authorization: Bearer dev-read-token`.

For a LAN client, set `bind` to the Mac's LAN address in the config file. The server refuses `0.0.0.0` and `::`.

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
  "password": "your-actual-password",
  "dataDir": "/Users/aaron/.actual",
  "tokens": [{ "name": "cursor", "token": "replace-me", "readOnly": true }],
  "entities": {
    "personal": "Personal",
    "aaronvick": "AaronVick"
  }
}
```

Writes stay off unless `writesEnabled` is true and the token is not read-only. Every write is appended to the audit log.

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
      "env": { "HOUSEHOLD_MCP_SAMPLE": "1" }
    }
  }
}
```

Claude Desktop uses the same command form in `claude_desktop_config.json`.

A generic HTTP client posts to the streamable HTTP URL with the bearer token.

Remote access later can go through Tailscale or a Cloudflare tunnel. This setup does not configure either. Keep the MCP bind on localhost or the LAN address.
