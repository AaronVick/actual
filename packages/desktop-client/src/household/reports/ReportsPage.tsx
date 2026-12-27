import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { monthlySpend, netWorth, spendByCategory } from '@actual-app/household';
import type { Books } from '@actual-app/household';

import { useNavigate } from '#hooks/useNavigate';
import { Amount, EmptyNote, Panel } from '#household/foundation/components';

export function ReportsPage({ books }: { books: Books }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [category, setCategory] = useState<string | null>(null);
  const month = books.asOf.slice(0, 7);
  const income = books.transactions
    .filter(
      transaction =>
        transaction.date.startsWith(month) && transaction.amount > 0,
    )
    .reduce((total, transaction) => total + transaction.amount, 0);
  const spending = monthlySpend(books);
  const spend = spendByCategory(books);
  const detail = category
    ? books.transactions.filter(
        transaction =>
          transaction.category === category &&
          transaction.date.startsWith(month) &&
          transaction.amount < 0,
      )
    : [];

  return (
    <div className="household-stack">
      <Panel title={t('This month')}>
        <div className="household-row">
          <span>
            <Trans>Income</Trans>
          </span>
          <Amount value={income} />
        </div>
        <div className="household-row">
          <span>
            <Trans>Spending</Trans>
          </span>
          <Amount value={spending} />
        </div>
        <div className="household-row">
          <span>
            <Trans>Income minus spending</Trans>
          </span>
          <Amount value={income - spending} />
        </div>
        <div className="household-row">
          <span>
            <Trans>Net worth</Trans>
          </span>
          <Amount value={netWorth(books)} />
        </div>
        <p>
          <button
            type="button"
            className="household-text-link"
            onClick={() => navigate('/overview/combined')}
          >
            <Trans>Open the read-only combined net worth</Trans>
          </button>
        </p>
      </Panel>
      <Panel title={t('Spending by category')}>
        {spend.length === 0 ? (
          <EmptyNote>
            <Trans>No spending this month.</Trans>
          </EmptyNote>
        ) : (
          spend.map(row => (
            <button
              key={row.category}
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
              onClick={() => setCategory(row.category)}
            >
              <span>{row.category}</span>
              <Amount value={row.amount} />
            </button>
          ))
        )}
      </Panel>
      {category && (
        <Panel title={category}>
          {detail.map(transaction => (
            <div key={transaction.id} className="household-row">
              <span>
                {transaction.date} · {transaction.payee}
              </span>
              <Amount value={transaction.amount} />
            </div>
          ))}
        </Panel>
      )}
    </div>
  );
}
