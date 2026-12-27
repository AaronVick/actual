import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import {
  cashFlow,
  collectAlerts,
  expandSchedules,
  formatMoney,
  monthlySpend,
  netWorth,
  ownerTransfers,
  spendByCategory,
  upcoming,
} from '@actual-app/household';
import type { Books } from '@actual-app/household';

import { useNavigate } from '#hooks/useNavigate';
import { Amount, EmptyNote, Panel } from '#household/foundation/components';

const HELPERS = [
  ['close', 'Monthly close'],
  ['cleanup', 'Cleanup queue'],
  ['watchers', 'Watchers'],
  ['guard', 'Books guard'],
  ['paperwork', 'Paperwork reader'],
  ['proposals', 'Proposals'],
  ['yearend', 'Year-end pack'],
  ['chat', 'Chat'],
] as const;

type HelperId = (typeof HELPERS)[number][0];

function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function localAnswer(books: Books, question: string): string {
  const text = question.trim().toLowerCase();
  const other = books.entity === 'personal' ? 'aaronvick' : 'personal';
  if (text.includes(other)) {
    return `Helpers only answer for ${books.name}. Switch books to ask about the other file.`;
  }
  if (text.includes('net worth')) {
    return `${books.name} net worth is ${formatMoney(netWorth(books))}.`;
  }
  const category = books.categories.find(name =>
    text.includes(name.toLowerCase()),
  );
  if (category) {
    const spent = books.transactions
      .filter(
        transaction =>
          transaction.category === category &&
          transaction.date.startsWith(books.asOf.slice(0, 7)) &&
          transaction.amount < 0,
      )
      .reduce((total, transaction) => total + Math.abs(transaction.amount), 0);
    return `${books.name} spent ${formatMoney(spent)} on ${category} this month.`;
  }
  if (text.includes('spend') || text.includes('spending')) {
    const top = spendByCategory(books)[0];
    return `${books.name} has spent ${formatMoney(monthlySpend(books))} this month${
      top ? `, most of it in ${top.category}` : ''
    }.`;
  }
  if (text.includes('bill') || text.includes('due')) {
    const next = upcoming(
      expandSchedules(books.schedules, books.asOf, addDays(books.asOf, 45)),
      books.asOf,
      45,
    )[0];
    return next
      ? `The next ${books.name} item is ${next.name} on ${next.date} for ${formatMoney(next.amount)}.`
      : `${books.name} has nothing scheduled in the next 45 days.`;
  }
  if (text.includes('account') || text.includes('balance')) {
    return books.accounts
      .map(account => `${account.name} ${formatMoney(account.balance)}`)
      .join('. ');
  }
  return `${books.name} net worth is ${formatMoney(netWorth(books))}. Spending this month is ${formatMoney(monthlySpend(books))}.`;
}

export function HelpersPage({ books }: { books: Books }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [helper, setHelper] = useState<HelperId>('close');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [status, setStatus] = useState('');
  const month = books.asOf.slice(0, 7);
  const flow = cashFlow(books, month);
  const monthRows = books.transactions.filter(transaction =>
    transaction.date.startsWith(month),
  );
  const unsure = books.transactions.filter(
    transaction =>
      !transaction.category || transaction.category === 'Uncategorized',
  );
  const alerts = collectAlerts(books);
  const year = books.asOf.slice(0, 4);
  const monthTransfers = ownerTransfers(books).filter(transfer =>
    transfer.date.startsWith(month),
  );
  const yearTotals = books.transactions
    .filter(
      transaction =>
        transaction.date.startsWith(year) && transaction.amount < 0,
    )
    .reduce<Record<string, number>>((totals, transaction) => {
      const category = transaction.category || 'Uncategorized';
      totals[category] = (totals[category] ?? 0) + Math.abs(transaction.amount);
      return totals;
    }, {});

  function ask() {
    const trimmed = question.trim();
    if (!trimmed) {
      return;
    }
    setStatus(
      t('Anthropic is not connected. This answer comes from the open book.'),
    );
    setAnswer(localAnswer(books, trimmed));
  }

  return (
    <div className="household-stack">
      <Panel title={t('Helpers')}>
        <p className="household-muted">
          <Trans>
            Helpers watch this book and offer drafts. Chat is one place to ask.
            They never move money, and they never show the Anthropic key.
          </Trans>
        </p>
        <p className="household-muted">
          <Trans>
            The key file is anthropic.key in the secrets folder on this Mac.
            Without that file, helpers still work from the open book.
          </Trans>
        </p>
        <div className="household-actions">
          {HELPERS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              className="household-choice"
              aria-pressed={helper === id}
              onClick={() => setHelper(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </Panel>

      {helper === 'close' && (
        <Panel title={t('Monthly close')}>
          <div className="household-row">
            <span>
              <Trans>In</Trans>
            </span>
            <Amount value={flow.inflow} />
          </div>
          <div className="household-row">
            <span>
              <Trans>Out</Trans>
            </span>
            <Amount value={flow.outflow} />
          </div>
          <div className="household-row">
            <span>
              <Trans>What changed</Trans>
            </span>
            <Amount value={flow.net} />
          </div>
          {books.entity === 'aaronvick' && (
            <div>
              <p>
                <Trans>Draft owner draws and reimbursements</Trans>
              </p>
              {monthTransfers.length === 0 ? (
                <EmptyNote>
                  <Trans>No owner transfers are drafted for this month.</Trans>
                </EmptyNote>
              ) : (
                monthTransfers.map(transfer => (
                  <div key={transfer.id} className="household-row">
                    <span>
                      {transfer.date} · {transfer.direction} · {transfer.note}
                    </span>
                    <Amount value={transfer.amount} />
                  </div>
                ))
              )}
              <p className="household-muted">
                <Trans>
                  These drafts stay unrecorded until they are approved.
                </Trans>
              </p>
            </div>
          )}
          {monthRows.slice(0, 12).map(transaction => (
            <button
              key={transaction.id}
              type="button"
              className="household-row"
              style={{
                width: '100%',
                background: 'transparent',
                borderLeft: 0,
                borderRight: 0,
                borderTop: 0,
                color: 'inherit',
                cursor: 'pointer',
              }}
              onClick={() =>
                navigate(`/overview/accounts?account=${transaction.accountId}`)
              }
            >
              <span>
                {transaction.date} · {transaction.payee}
              </span>
              <Amount value={transaction.amount} />
            </button>
          ))}
        </Panel>
      )}

      {helper === 'cleanup' && (
        <Panel title={t('Cleanup queue')}>
          {unsure.length === 0 ? (
            <EmptyNote>
              <Trans>Nothing unsure is waiting for review.</Trans>
            </EmptyNote>
          ) : (
            unsure.slice(0, 20).map(transaction => (
              <div key={transaction.id} className="household-row">
                <span>
                  {transaction.date} · {transaction.payee}
                  <span className="household-muted">
                    {' '}
                    · <Trans>Unsure</Trans>
                  </span>
                </span>
                <Amount value={transaction.amount} />
              </div>
            ))
          )}
        </Panel>
      )}

      {helper === 'watchers' && (
        <Panel title={t('Watchers')}>
          {alerts.length === 0 ? (
            <EmptyNote>
              <Trans>Nothing needs a look right now.</Trans>
            </EmptyNote>
          ) : (
            alerts.map(alert => (
              <div key={alert.id} className="household-row">
                <span>
                  {alert.title}. {alert.detail}
                </span>
              </div>
            ))
          )}
        </Panel>
      )}

      {helper === 'guard' && (
        <Panel title={t('Books guard')}>
          <EmptyNote>
            <Trans>
              Charges that look like they belong on the other book will show
              here, with a one-click move after you confirm.
            </Trans>
          </EmptyNote>
        </Panel>
      )}

      {helper === 'paperwork' && (
        <Panel title={t('Paperwork reader')}>
          <label>
            <Trans>Drop a PDF statement</Trans>
            <input
              className="household-field"
              type="file"
              accept="application/pdf"
            />
          </label>
          <p className="household-muted">
            <Trans>
              Extracted values stay on this page until you confirm them. Nothing
              is recorded before that.
            </Trans>
          </p>
        </Panel>
      )}

      {helper === 'proposals' && (
        <Panel title={t('Proposals')}>
          <p>
            <Trans>
              A draft budget, payoff plan, or what-if shows its math here.
              Nothing changes until you approve it.
            </Trans>
          </p>
          <button
            type="button"
            className="household-choice"
            onClick={() => navigate('/overview/whatif')}
          >
            <Trans>Open what-if</Trans>
          </button>
        </Panel>
      )}

      {helper === 'yearend' && (
        <Panel title={t('Year-end pack')}>
          {Object.keys(yearTotals).length === 0 ? (
            <EmptyNote>
              <Trans>No category totals for this year yet.</Trans>
            </EmptyNote>
          ) : (
            Object.entries(yearTotals)
              .sort(([left], [right]) => left.localeCompare(right))
              .map(([category, amount]) => (
                <div key={category} className="household-row">
                  <span>
                    {year} · {category}
                  </span>
                  <Amount value={amount} />
                </div>
              ))
          )}
          <p className="household-muted">
            <Trans>
              Open questions: which charges are mixed between the books, which
              owner transfers are draws, and which statements are still missing.
            </Trans>
          </p>
        </Panel>
      )}

      {helper === 'chat' && (
        <Panel title={t('Chat')}>
          <p className="household-muted">
            <Trans>Answers stay inside</Trans> {books.name}.
          </p>
          <label>
            <Trans>Question</Trans>
            <input
              className="household-field"
              value={question}
              onChange={event => setQuestion(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter') {
                  ask();
                }
              }}
            />
          </label>
          <button type="button" className="household-choice" onClick={ask}>
            <Trans>Ask</Trans>
          </button>
          {status && <p className="household-muted">{status}</p>}
          {answer && <p>{answer}</p>}
        </Panel>
      )}

      <Panel title={t('Activity log')}>
        <EmptyNote>
          <Trans>
            Helper changes appear here, each with one-click undo. No helper has
            changed this book yet.
          </Trans>
        </EmptyNote>
      </Panel>
    </div>
  );
}
