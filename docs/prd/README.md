# Walk lists

Each file is a walk for one area of My Money. Appearance walks cover Light, Dark, and System.

| Area        | Walk                                             | Code                                                 |
| ----------- | ------------------------------------------------ | ---------------------------------------------------- |
| Home        | [home.md](home.md)                               | `packages/desktop-client/src/household/foundation/`  |
| Register    | [accounts-register.md](accounts-register.md)     | `packages/desktop-client/src/household/register/`    |
| Budgets     | [categories-budgets.md](categories-budgets.md)   | `packages/desktop-client/src/household/budgets/`     |
| Bills       | [bills.md](bills.md)                             | `packages/desktop-client/src/household/bills/`       |
| Reports     | [reports.md](reports.md)                         | `packages/desktop-client/src/household/reports/`     |
| Investments | [investments.md](investments.md)                 | `packages/desktop-client/src/household/investments/` |
| Forecast    | [forecast-what-if.md](forecast-what-if.md)       | `packages/desktop-client/src/household/forecast/`    |
| Helpers     | [helpers.md](helpers.md)                         | `packages/desktop-client/src/household/helpers/`     |
| Connections | [connections-privacy.md](connections-privacy.md) | `packages/desktop-client/src/household/connections/` |

Shared tokens and components come only from `foundation/`. Each area owns its folder and its `/overview/<page>` route. The shell in `HouseholdApp.tsx` loads the book and switches pages.
