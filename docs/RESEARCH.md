# Research notes

Findings that shaped this fork. Reviewed December 2026. Sample data only; no live bank connections.

## What people praise

**Copilot Money** is the design benchmark. Reviews keep coming back to the same things: a calm dashboard, category drill-down from a chart into the transactions behind it, recurring-charge detection, and categorization that learns when you correct a category. The net-worth trend is the screen people say they open the app for. Sources: [Penny Hoarder review](https://www.thepennyhoarder.com/budgeting/budgeting-copilot-money-review/), [DollarScout review](https://www.dollarscout.net/personal-finance/reviews/copilot/).

**Monarch** is praised for a customizable dashboard (net worth, cash flow, budget, investments, goals), assets-minus-liabilities net worth over time, and reports you can filter and save. The monthly review walks cash flow, budget progress, and net worth in one pass. Sources: [PCMag](https://uk.pcmag.com/personal-finance-apps/153640/monarch), [Sacramento Bee](https://www.sacbee.com/news/business/article318682681.html), [Monarch monthly review](https://help.monarch.com/hc/en-us/articles/4402543752468-Monthly-Progress-Report).

**Lunch Money** is praised for rules you can read and reorder, suggested rules from edits, recurring items with missing-payment status, and projections from those recurring items. Sources: [rules](https://lunchmoney.app/features/rules), [recurring](https://lunchmoney.app/features/recurring-expenses/), [Finny review](https://getfinny.app/blog/lunch-money-review-2026).

**YNAB** is praised for envelope budgeting and loan payoff timelines. Actual already covers the envelope method, so this fork adds the payoff timeline rather than a second budget engine. Source: [90-day comparison](https://genwealth.io/articles/ynab-vs-monarch-vs-copilot-i-tested-all-3-for-90-days-heres).

**Quicken Simplifi** is the cash-flow reference: projected balances up to a year ahead, what-if scenarios, and low-balance warnings. Source: [Quicken cash-flow comparison](https://www.quicken.com/blog/best-money-management-apps-for-cash-flow-reporting-in-2026/).

**Rocket Money** is the subscription reference: detect recurring charges, put bills on a timeline, and flag price increases. It does not forecast balances. Sources: [CNBC Select](https://www.cnbc.com/select/rocket-money-review/), [Rocket Money bills](https://www.rocketmoney.com/learn/personal-finance/tracking-expenses-with-rocket-money).

## What people complain about

- Copilot: no Android app, a thinner web app (Goals and Cash Flow missing on the web for a long stretch), US accounts only, price, and Plaid dependency. Sources: [Subgrove](https://subgrove.com/blog/copilot-money-android), [Pocket Clear](https://pocketclear.app/blog/leaving-copilot-money.html).
- Monarch: cash-flow forecasting treated as a core need and then discussed as a paid tier; goals that stopped linking to the transactions that fund them; recurring detection that users cannot easily override. Sources: [forecasting thread](https://www.reddit.com/r/MonarchMoney/comments/1wvfc7d/forecasting_looks_promising_and_is_exactly_what_i/), [goals thread](https://www.reddit.com/r/MonarchMoney/comments/1qgte8x/the_new_goals_system_is_a_massive_downgrade_and_i/), [recurring and goals thread](https://www.reddit.com/r/MonarchMoney/comments/1w1qybe/monarch_is_great_overall_but_i_have_some_issues/).
- YNAB: sinking-fund targets are confusing, especially refill-after-spending. Source: [sinking fund thread](https://www.reddit.com/r/ynab/comments/1w79nbx/better_sinking_fund_targets/).
- Lunch Money: investments are balances only, with no holdings. Source: [Lunch Money imports](https://support.lunchmoney.app/guides/automatic-imports).
- Actual: no receipt attachments ([#530](https://github.com/actualbudget/actual/issues/530); a December 2026 comment still asks to attach a file to a transaction). Category suggestions that are not forced rules were requested in [#7001](https://github.com/actualbudget/actual/issues/7001); the experimental suggestions PR [#9939](https://github.com/actualbudget/actual/pull/9939) was closed unmerged on 26 December 2026. Import matching a file to the right account was requested in [#9065](https://github.com/actualbudget/actual/issues/9065). The 2026 roadmap still lists a goals UI, loan account types, and mobile parity. Source: [Actual 2026 roadmap](https://actualbudget.org/blog/roadmap-for-2026/). Release 26.12.0 already has tags, schedules, reports, a calendar card, experimental balance forecast, and goal rings. Source: [release notes](https://actualbudget.org/docs/releases/).

## UI patterns worth copying

- One dashboard with net worth, this month's spend, savings rate, upcoming bills, and budget progress.
- Chart drill-down: click a category or a month and see the transactions.
- A bill calendar, not only a schedule list.
- Recurring charges with monthly and yearly cost, and a flag when the amount changes.
- Forward cash flow, plus a what-if that draws baseline and scenario on the same chart.
- Keyboard speed: search and jump without hunting through menus.
- Light and dark themes that both look finished, and a layout that still works on a phone.

## What this fork ships, and what it leaves

Ship, because these are table stakes or explicitly requested:

- Financial calendar, subscription detection with price-change flags, anomaly alerts
- Manual investment holdings, allocation, and simple performance
- Debt avalanche and snowball
- Cash-flow forecast and what-if (purchase, cancel a subscription, extra savings, early payoff)
- Customizable dashboard, Cmd-K, entity switcher for Personal and AaronVick
- Goals and sinking funds that stay tied to a target balance and a monthly set-aside
- Net-worth history
- Category suggestions learned from edits, on top of Actual's existing rules
- Full-text search across payee, notes, category, and tags
- CSV import with duplicate detection; OFX/QFX stay on Actual's importer
- Local receipt files linked from a transaction, stored beside the budget data
- One-click export, scheduled local backup, and an encrypted backup file
- AaronVick P&L, cash flow, tax-deductible tag report, accountant CSV, owner contributions and distributions
- Read-only combined net worth
- MCP tools for the reads and the gated writes

Already in Actual, so this fork uses them rather than rebuilding them: accounts, the register, splits, envelope budgets, rules, tags, schedules, CSV/OFX/QFX import, reports, light and dark themes, and the installable PWA.

Deferred, with the reason:

- Automatic bank sync. Useful, but this phase is local sample data on a home Mac, and Actual already has sync providers.
- Subscription cancellation and bill negotiation. Those need a third party acting on the accounts.
- Receipt OCR and automatic splits. Attachment storage is the part tax time actually needs; OCR is unreliable enough to wait.
- Live market quotes. Holdings use prices entered by hand, as requested.
- A rewrite of Actual's transaction table. Upstream is already planning that; changing it here would make merges harder.
- Multi-user access. There is one user.
