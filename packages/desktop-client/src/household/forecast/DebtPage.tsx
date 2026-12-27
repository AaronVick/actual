import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { formatMoney, payoffPlan } from '@actual-app/household';
import type { Books } from '@actual-app/household';

import { LineChart } from '#household/foundation/charts';
import { Card, Empty, ghostButton } from '#household/foundation/components';

export function DebtPage({ books, accent }: { books: Books; accent: string }) {
  const { t } = useTranslation();
  const [strategy, setStrategy] = useState<'avalanche' | 'snowball'>(
    'avalanche',
  );
  const [extra, setExtra] = useState(10000);
  if (books.debts.length === 0) {
    return (
      <Card title={t('Debt')}>
        <Empty
          title={t('No debts on this book')}
          detail="Loans and cards on Personal show a payoff timeline here."
        />
      </Card>
    );
  }
  const plan = payoffPlan(books.debts, extra, strategy);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Card title={t('Payoff plan')}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <button
            type="button"
            style={ghostButton}
            onClick={() => setStrategy('avalanche')}
          >
            <Trans>Avalanche</Trans>
          </button>
          <button
            type="button"
            style={ghostButton}
            onClick={() => setStrategy('snowball')}
          >
            <Trans>Snowball</Trans>
          </button>
          <label>
            <Trans>Extra</Trans>{' '}
            <input
              type="number"
              value={extra / 100}
              onChange={event =>
                setExtra(Math.round(Number(event.target.value) * 100))
              }
            />
          </label>
        </div>
        <div>
          {plan.months} months · interest {formatMoney(plan.totalInterest)} ·
          order {plan.order.join(', ')}
        </div>
        <LineChart
          accent={accent}
          series={plan.schedule
            .filter((_, index) => index % 3 === 0)
            .map(point => ({
              label: String(point.month),
              value: point.remaining,
            }))}
        />
      </Card>
    </div>
  );
}
