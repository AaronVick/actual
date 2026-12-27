import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { formatMoney } from '@actual-app/household';
import type { Books } from '@actual-app/household';

import { Amount, EmptyNote, Panel } from '#household/foundation/components';

export function BudgetPage({ books }: { books: Books }) {
  const { t } = useTranslation();
  const [category, setCategory] = useState<string | null>(null);
  const month = books.asOf.slice(0, 7);
  const lines = books.budget;
  const detail = category
    ? books.transactions.filter(
        transaction =>
          transaction.category === category &&
          transaction.date.startsWith(month),
      )
    : [];

  return (
    <div className="household-stack">
      <Panel title={t('Budget')}>
        {lines.length === 0 ? (
          <EmptyNote>
            <Trans>No budget is set for this month.</Trans>
          </EmptyNote>
        ) : (
          lines.map(line => {
            const remaining = line.budgeted - line.spent;
            return (
              <button
                key={line.category}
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
                onClick={() => setCategory(line.category)}
              >
                <span>
                  {line.category}
                  <span className="household-muted">
                    {' '}
                    · <Trans>Planned</Trans> {formatMoney(line.budgeted)} ·{' '}
                    <Trans>Spent</Trans> {formatMoney(line.spent)}
                    {remaining < 0 ? (
                      <>
                        {' '}
                        · <Trans>Over plan</Trans>
                      </>
                    ) : null}
                  </span>
                </span>
                <span>
                  <span className="household-muted">
                    <Trans>Remaining</Trans>{' '}
                  </span>
                  <Amount value={remaining} />
                </span>
              </button>
            );
          })
        )}
      </Panel>
      {category && (
        <Panel title={category}>
          {detail.length === 0 ? (
            <EmptyNote>
              <Trans>No spending in this category this month.</Trans>
            </EmptyNote>
          ) : (
            detail.map(transaction => (
              <div key={transaction.id} className="household-row">
                <span>
                  {transaction.date} · {transaction.payee}
                </span>
                <Amount value={transaction.amount} />
              </div>
            ))
          )}
        </Panel>
      )}
    </div>
  );
}
