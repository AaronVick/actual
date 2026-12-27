# Helpers

Helpers watch the open book and offer drafts. Chat is one place to ask a question. They use Anthropic when the key file is on this Mac. They never mix Personal and AaronVick, they never move money, and they never show the key.

The key file is `~/Library/Application Support/AaronFinance/secrets/anthropic.key`, mode 600. The local app reads that file. The page never asks for the key and never prints it.

## Home path

1. Start on My Money.
2. Read the watchers on Home, or open the notifications tray.
3. Choose Helpers for the monthly close, the cleanup queue, books guard, paperwork, proposals, the year-end pack, and chat.
4. Open the activity log from Helpers when a helper has changed the book.

## Monthly close walk

1. Set appearance to Light.
2. Open Helpers for Personal with Demo data.
3. Choose Monthly close, or open it on the 1st from Home.
4. Confirm one page for Personal: money in, money out, and what changed from the previous month.
5. Open one figure and confirm the transactions behind it.
6. Switch to AaronVick and open Monthly close.
7. Confirm the bookkeeper view lists draft owner draws and reimbursements.
8. Confirm those drafts are not recorded until they are approved.
9. Choose Close this month on demand and confirm a new close for the open book.

## Cleanup queue walk

1. Open Helpers for Personal with Demo data.
2. Choose Cleanup queue.
3. Confirm sure categorizations, splits, transfer matches, and refund matches are already applied or listed as done.
4. Confirm only unsure items remain in the review queue.
5. Approve one item with one click and confirm the register updates.
6. Fix one item and confirm the correction becomes a rule.
7. Confirm a later matching payee uses that rule.

## Watchers walk

1. Open My Money for Personal with Demo data.
2. Confirm Home shows quiet watcher notes for a bill amount change, a new recurring charge, a duplicate, idle cash, or a payment that will not clear before payday.
3. Open the notifications tray and confirm the same notes, with no extra noise.
4. Open one note and confirm it names the source transactions or the forecast.
5. Switch to AaronVick and confirm Personal notes are gone.

## Books guard walk

1. Open Helpers for AaronVick with Demo data.
2. Choose Books guard.
3. Confirm a charge that looks personal is flagged, with the reason and the source transaction.
4. Move it with one click and confirm it leaves AaronVick only after that confirmation path for a cross-book move.
5. Switch to Personal and confirm a charge that looks like business is flagged, with one-click move.

## Paperwork reader walk

1. Open Helpers for Personal.
2. Drop a PDF statement, such as a NorthWestern Mutual annual statement.
3. Confirm extracted values, loans, or premiums are shown with the page they came from.
4. Confirm each value is matched to an account, and a mismatch is flagged.
5. Confirm nothing is recorded until Confirm is chosen.
6. Cancel and confirm the book is unchanged.

## Proposals walk

1. Open Helpers for Personal.
2. Ask for a draft budget, a payoff plan, or a what-if.
3. Confirm the proposal shows the math.
4. Confirm no money moves and no budget line changes until Approve.
5. Approve one proposal and confirm the activity log records it.
6. Undo that change from the activity log with one click.

## Year-end pack walk

1. Open Helpers for Personal.
2. Choose Year-end pack.
3. Confirm tax-ready category totals for Personal.
4. Confirm open questions an accountant would ask.
5. Switch to AaronVick and confirm the pack uses that book's totals only.

## Chat walk

1. Open Helpers.
2. Ask one question about the open book, such as this month's spending or the next bill.
3. Confirm the answer names sources and stays inside the open book.
4. Ask about the other book and confirm the refusal names the open book.

## MCP walk

1. From a local agent, call the household MCP read tools for monthly close, cleanup, watchers, books guard, paperwork, proposals, and the year-end pack.
2. Confirm each tool takes `personal` or `aaronvick` and returns only that book.
3. Call a propose tool and confirm the draft waits for approval in the app.
4. Confirm a read-only token cannot approve a proposal.

## Light walk

1. Set appearance to Light.
2. Walk monthly close, the cleanup queue, watchers, books guard, paperwork, a proposal, the year-end pack, and one chat question for Personal with Demo data.
3. Confirm figures, sources, and uncertainty labels are readable on the light background.

## Dark walk

1. Set appearance to Dark.
2. Repeat the light walk.
3. Confirm helper text, amounts, and the notifications tray stay readable.

## Follow-system walk

1. Set appearance to System.
2. Open Helpers and the notifications tray.
3. Change the computer appearance and confirm both follow.
4. Restore the previous computer appearance.

## Catch-alls

- If `anthropic.key` is missing, helpers still run from the book, mark where a model would have helped, and say Anthropic is not connected.
- If Anthropic cannot be reached, the same fallback applies.
- An uncertain figure is marked uncertain. A sure figure names its source.
- The user can correct any helper result.
- Every change a helper makes is in the activity log, with one-click undo.
- Helpers never move money between accounts or institutions.
- Demo data off uses the live book only.
- The other book's figures never appear in this book's helpers.
- The key, bank tokens, and passwords are never shown.
