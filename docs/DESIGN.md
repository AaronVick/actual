# Design

Reviewed 27 December 2026. This note is the visual and interaction direction for Aaron's two books, Personal and AaronVick. It describes what the screens should feel like. It does not choose libraries or file layout.

## What felt wrong

The current Overview reads as a stack of metric tiles and a long left menu. The numbers are present, and the page still feels unfinished: tight type, a tinted header, pill buttons, and no quiet place to see accounts, bills, and the month together. Aaron asked for a comfy Microsoft Money Plus "My Money" home, with light mode and dark mode, using current interface practice.

## References

**Microsoft Money Plus, My Money.** The home page is a personal picture, not a news feed. Modules sit in at most two columns: favorite accounts, bills and deposits, budget summary, spending by category, investment summary, cash-flow forecast, and reminders. Each module is a short list with a heading. A person can see the month without opening a register. Sources: [About the home page](http://msmoney.helpmax.net/en/getting-started-with-money/about-the-home-page/), [home page modules](http://moneymvps.org/faq/article/310.aspx).

**HomeBank.** The main window is the account list with balances. Opening an account shows a register: date, payee, category, amount, and a running balance, with a quick search and a cleared total. The register is the daily tool. Source: [HomeBank help](https://doc.nfrappe.fr/doku.php?id=logiciel%3Abureautique%3Ahomebank%3Aaide).

**Moneyspire 2027.** The register stays readable: clearer rows, a balance column, group totals, and a status line for the selected rows. Overview can hide empty categories and accounts that should stay out of net worth. Reminders show the account they belong to. Light appearance can be forced, and the rest of the app follows the system. Sources: [Moneyspire 2027](https://www.moneyspire.com/blog/introducing-the-new-moneyspire-2027/), [preferences](https://kb.moneyspire.com/article/27-preferences-options).

**Lunch Money Overview.** A period summary, accounts grouped with balances, and spending against the budget. Clicking an account opens that account's activity. Source: [Lunch Money Overview](https://support.lunchmoney.app/home/overview).

**Apple appearance guidance, 2025–2026.** People expect the app to follow the system appearance, including a change while the app is open. Dark mode is its own palette. Text contrast stays at least 4.5:1. Translucent chrome belongs on navigation, and the content itself stays solid and readable. Sources: [Dark Mode](https://developer.apple.com/design/human-interface-guidelines/dark-mode), [Materials](https://developer.apple.com/design/human-interface-guidelines/materials).

## Direction

The home is **My Money**. It opens on the current book and shows two columns of panels:

- Favorite accounts, with balances and a path into the register
- Bills and deposits coming up
- Reminders that need a look
- Budget summary for this month
- Spending by category
- Investment summary
- A short cash-flow look ahead

The left side of the window is a short list of places: Home, Accounts, Budget, Bills, Reports, Investments, Forecast, What-if, Helpers, Connections, and Combined. Older Overview pages stay reachable from the jump menu, so nothing already built disappears.

Accounts opens as a list, then a register. The register uses tabular figures, a running balance, and a search field. Amounts keep a sign or a label, so color is never the only cue.

Budget shows each category's planned amount, spent amount, and what remains. Reports gathers income, spending, and net worth for the open book. Investments, forecast, and what-if keep the calculations already in the books and sit in the same panel style.

Helpers sit inside the book: a monthly close, a cleanup queue, quiet watchers on Home and in a notifications tray, a books guard, a paperwork reader, draft proposals, and a year-end pack. Chat is one surface on the Helpers page. They do not mix Personal and AaronVick. They show sources, mark uncertainty, and wait for approval before a change. If the Anthropic key file is not on this Mac, they still work from the book and say so.

Connections lists only the institutions for the open book, and says where the data lives.

## Appearance

Three choices: Light, Dark, and System. System follows the Mac and updates if the Mac appearance changes while the window is open.

Light mode uses a warm paper background, white panels, and ink-colored type. Dark mode uses a deep charcoal background, slightly lifted panels, and off-white type. Neither mode is a straight invert of the other. Positive and negative amounts stay distinguishable in both.

Type is the system UI face already on the Mac, with tabular numbers for money. Panels have a quiet border and little shadow. The header names the book and the page. It does not use a colored wash.

Spacing is comfortable: panel padding, readable row height, and a home that fits a laptop window without feeling cramped. On a narrow window the two columns become one.

## Rules that stay

- Personal and AaronVick stay separate files. Combined net worth is read-only.
- Sample data appears only when Demo data is on. Live Personal and AaronVick never receive sample rows.
- Actual remains the ledger. These screens read and present that ledger.
- Tokens, passwords, and bank access details are never shown on these pages.
