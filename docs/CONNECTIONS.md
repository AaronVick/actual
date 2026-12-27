# Account connections

Checked on 27 December 2026 against the SimpleFIN Bridge institution search. SimpleFIN says it outsources institution access to MX. MX does not publish a public institution directory, so the supported column is the SimpleFIN search result, not a separate MX lookup.

Search page: [https://beta-bridge.simplefin.org/search-institutions](https://beta-bridge.simplefin.org/search-institutions)

MX is named as the provider on the [SimpleFIN security policy](https://beta-bridge.simplefin.org/info/security) and the [SimpleFIN privacy policy](https://beta-bridge.simplefin.org/info/privacy).

| Institution          | Entity           | Method           | Supported | Source                                                                                                                                                                                                  |
| -------------------- | ---------------- | ---------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NorthWestern Mutual  | Personal         | SimpleFIN Bridge | Y         | [search NorthWestern Mutual](https://beta-bridge.simplefin.org/search-institutions?query=NorthWestern%20Mutual) lists NorthWestern Mutual. Northwestern Mutual Credit Union is a different institution. |
| Regions Bank         | Personal         | SimpleFIN Bridge | Y         | [search Regions Bank](https://beta-bridge.simplefin.org/search-institutions?query=Regions%20Bank) lists Regions Bank and Regions Bank Business Credit Card.                                             |
| E*Trade              | Personal         | SimpleFIN Bridge | Y         | [search E*Trade](https://beta-bridge.simplefin.org/search-institutions?query=E*Trade) lists E*Trade and E*Trade - SecurityCode Login.                                                                   |
| Acorns               | Personal         | SimpleFIN Bridge | Y         | [search Acorns](https://beta-bridge.simplefin.org/search-institutions?query=Acorns) lists Acorns.                                                                                                       |
| Robinhood            | Personal         | SimpleFIN Bridge | Y         | [search Robinhood](https://beta-bridge.simplefin.org/search-institutions?query=Robinhood) lists Robinhood. The same search marks Robinhood Gold Card and Robinhood Banking as not yet supported.        |
| Mercury Bank         | AaronVick        | SimpleFIN Bridge | Y         | [search Mercury](https://beta-bridge.simplefin.org/search-institutions?query=Mercury) lists Mercury Bank and Mercury MasterCard.                                                                        |
| Fidelity Investments | AaronVick, later | SimpleFIN Bridge | Y         | [search Fidelity](https://beta-bridge.simplefin.org/search-institutions?query=Fidelity) lists Fidelity Investments. Other Fidelity-named banks in that search are different institutions.               |

The institution search says a connection is offered. It does not say whether a given login returns transactions, holdings, or a policy value. After the first sync, if an account arrives with a balance and no transactions, that balance still counts in net worth and, for brokerage and policy accounts, on the investments page.

## Fallbacks

- Mercury: if SimpleFIN data is unusable, create a Mercury **Read Only** API token. [Mercury getting started](https://docs.mercury.com/docs/getting-started) says a read-only token can fetch account data and cannot move money. Save the token to the local secrets file. `packages/household-mcp/scripts/mercury-balances.mjs` reads balances for AaronVick only.
- Banks and cards: scheduled OFX, QFX, or CSV import in Actual, into the matching budget file.
- Brokerage, Acorns, Robinhood, E*Trade, Fidelity, and NorthWestern Mutual: if the sync only has a balance, keep that balance. If SimpleFIN cannot connect, import a holdings CSV with columns `symbol,name,shares,price,assetClass`. Policy values can be one row with shares `1` and price equal to the cash or policy value.

## Keep the books separate

Use two SimpleFIN app connections, one token for each budget file. A SimpleFIN app connection cannot be limited to certain institutions. Each token can see every account on that SimpleFIN login.

During setup, the claim script stores each token on the matching budget only when that budget does not already have a SimpleFIN access key, or when the token file is newer than the stored marker. It never clears an existing access key. If the access key is missing, it stores the setup token again so the next account fetch can claim it. The link script then opens each budget by its sync id and attaches only that book's institutions:

- Personal: NorthWestern Mutual, Regions Bank, E*Trade, Acorns, Robinhood.
- AaronVick: Mercury Bank now. Fidelity Investments later, when those accounts appear.

Actual supports SimpleFIN credentials per budget file. A token stored on Personal is not used by AaronVick. Book separation happens when accounts are linked, not by limiting the SimpleFIN app connection.

Setup tokens stay in `~/Library/Application Support/AaronFinance/secrets` with chmod 600. After Actual claims a setup token, the access URL stays in the local server database, and that database file is chmod 600. Tokens and access URLs are not committed, logged, or printed.

The Overview Connections page lists only the institutions for the open book. A holdings CSV import is refused when the holding name belongs to the other book.

The MCP server reads balances and transactions through Actual's API. Writes stay off unless the local config enables them.
