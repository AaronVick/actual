import { Trans, useTranslation } from 'react-i18next';

import { allocation, formatMoney, performance } from '@actual-app/household';
import type { Books } from '@actual-app/household';

import { useNavigate } from '#hooks/useNavigate';
import { BarChart } from '#household/foundation/charts';
import { Card, Empty, Metric } from '#household/foundation/components';

export function InvestmentsPage({
  books,
  accent,
}: {
  books: Books;
  accent: string;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  if (books.holdings.length === 0) {
    return (
      <Card title={t('Investments')}>
        <Empty
          title={t('No holdings on this book')}
          detail="Personal brokerage holdings live on the Personal book."
        />
        <button
          type="button"
          className="household-choice"
          onClick={() => navigate('/overview/import')}
        >
          <Trans>Add a holdings file</Trans>
        </button>
      </Card>
    );
  }
  const perf = performance(books.holdings);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div
        className="household-metrics"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 12,
        }}
      >
        <Metric label={t('Value')} value={formatMoney(perf.value)} />
        <Metric label={t('Gain')} value={formatMoney(perf.gain)} />
        <Metric
          label={t('Return')}
          value={`${(perf.returnRate * 100).toFixed(1)}%`}
        />
      </div>
      <Card title={t('Allocation')}>
        <BarChart
          accent={accent}
          bars={allocation(books.holdings).map(slice => ({
            label: slice.assetClass,
            value: slice.value,
            display: formatMoney(slice.value),
          }))}
        />
      </Card>
      <Card title={t('Holdings')}>
        {books.holdings.map(holding => (
          <div
            key={holding.symbol}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              padding: '6px 0',
            }}
          >
            <span>
              {holding.symbol === holding.name
                ? holding.name
                : `${holding.symbol} · ${holding.name}`}
            </span>
            <span>
              {holding.shares} · {formatMoney(holding.price)} ·{' '}
              {formatMoney(Math.round(holding.shares * holding.price))}
            </span>
          </div>
        ))}
      </Card>
    </div>
  );
}
