import { Trans, useTranslation } from 'react-i18next';

import {
  budgetProgress,
  cashFlow,
  collectAlerts,
  expandSchedules,
  forecastCash,
  holdingValue,
  monthlySpend,
  netWorth,
  portfolioValue,
  savingsRate,
  spendByCategory,
  upcoming,
} from '@actual-app/household';
import type { Account, Books } from '@actual-app/household';

import { FinancialText } from '#components/FinancialText';
import { useNavigate } from '#hooks/useNavigate';

import { Amount, EmptyNote, Panel } from './components';

const KIND_LABEL: Record<Account['kind'], string> = {
  checking: 'Checking',
  savings: 'Savings',
  credit: 'Credit',
  investment: 'Investments',
  loan: 'Loans',
};

function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function HomePage({ books }: { books: Books }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const spend = spendByCategory(books);
  const bills = upcoming(
    expandSchedules(books.schedules, books.asOf, addDays(books.asOf, 31)),
    books.asOf,
    21,
  );
  const progress = budgetProgress(books);
  const alerts = collectAlerts(books);
  const forecast = forecastCash(books, 30);
  const endBalance = forecast.at(-1)?.balance;

  return (
    <div className="household-home">
      <div className="household-stack">
        <Panel title={t('Favorite accounts')}>
          {books.accounts.length === 0 ? (
            <EmptyNote>
              <Trans>No accounts in this book yet.</Trans>
            </EmptyNote>
          ) : (
            books.accounts.map(account => (
              <button
                key={account.id}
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
                  navigate(`/overview/accounts?account=${account.id}`)
                }
              >
                <span>
                  {account.name}
                  <span className="household-muted">
                    {' '}
                    · {KIND_LABEL[account.kind]}
                  </span>
                </span>
                <Amount value={account.balance} />
              </button>
            ))
          )}
          <div className="household-row">
            <strong>
              <Trans>Net worth</Trans>
            </strong>
            <Amount value={netWorth(books)} />
          </div>
        </Panel>

        <Panel title={t('Bills and deposits')}>
          {bills.length === 0 ? (
            <EmptyNote>
              <Trans>Nothing is scheduled in the next three weeks.</Trans>
            </EmptyNote>
          ) : (
            bills.slice(0, 8).map(bill => (
              <div key={bill.id} className="household-row">
                <span>
                  {bill.date} · {bill.name}
                  <span className="household-muted">
                    {' '}
                    · {bill.amount >= 0 ? t('Deposit') : t('Bill')}
                  </span>
                </span>
                <Amount value={bill.amount} />
              </div>
            ))
          )}
        </Panel>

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
      </div>

      <div className="household-stack">
        <Panel title={t('Budget summary')}>
          {books.budget.length === 0 ? (
            <EmptyNote>
              <Trans>No budget is set for this month.</Trans>
            </EmptyNote>
          ) : (
            <>
              <div className="household-row">
                <span>
                  <Trans>Planned</Trans>
                </span>
                <Amount value={progress.budgeted} />
              </div>
              <div className="household-row">
                <span>
                  <Trans>Spent</Trans>
                </span>
                <Amount value={progress.spent} />
              </div>
              <div className="household-row">
                <span>
                  <Trans>Remaining</Trans>
                  {progress.budgeted - progress.spent < 0 ? (
                    <>
                      {' '}
                      · <Trans>Over plan</Trans>
                    </>
                  ) : null}
                </span>
                <Amount value={progress.budgeted - progress.spent} />
              </div>
            </>
          )}
        </Panel>

        <Panel title={t('Spending by category')}>
          {spend.length === 0 ? (
            <EmptyNote>
              <Trans>No spending this month.</Trans>
            </EmptyNote>
          ) : (
            spend.slice(0, 8).map(row => (
              <div key={row.category} className="household-row">
                <span>{row.category}</span>
                <Amount value={row.amount} />
              </div>
            ))
          )}
        </Panel>

        <Panel title={t('Investment summary')}>
          {books.holdings.length === 0 ? (
            <EmptyNote>
              <Trans>No holdings are stored for this book.</Trans>
            </EmptyNote>
          ) : (
            <>
              {books.holdings.slice(0, 6).map(holding => (
                <div key={holding.symbol} className="household-row">
                  <span>{holding.name}</span>
                  <Amount value={holdingValue(holding)} />
                </div>
              ))}
              <div className="household-row">
                <strong>
                  <Trans>Holdings total</Trans>
                </strong>
                <Amount value={portfolioValue(books.holdings)} />
              </div>
            </>
          )}
        </Panel>

        <Panel title={t('Cash flow')}>
          <div className="household-row">
            <span>
              <Trans>Spent this month</Trans>
            </span>
            <Amount value={monthlySpend(books)} />
          </div>
          <div className="household-row">
            <span>
              <Trans>Savings rate</Trans>
            </span>
            <FinancialText className="household-amount">
              {Math.round(savingsRate(books) * 100)}%
            </FinancialText>
          </div>
          <div className="household-row">
            <span>
              <Trans>Projected cash in 30 days</Trans>
            </span>
            <Amount value={endBalance ?? 0} />
          </div>
          <div className="household-row">
            <span>
              <Trans>Income minus spending</Trans>
            </span>
            <Amount value={cashFlow(books, books.asOf.slice(0, 7)).net} />
          </div>
        </Panel>
      </div>
    </div>
  );
}
