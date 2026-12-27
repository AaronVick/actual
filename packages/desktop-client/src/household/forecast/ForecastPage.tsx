import { Trans, useTranslation } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import { forecastCash, formatMoney, lowestPoint } from '@actual-app/household';
import type { Books } from '@actual-app/household';

import { useNavigate } from '#hooks/useNavigate';
import { LineChart } from '#household/foundation/charts';
import { Card } from '#household/foundation/components';

export function ForecastPage({
  books,
  accent,
}: {
  books: Books;
  accent: string;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const points = forecastCash(books, 90);
  const low = lowestPoint(points);
  return (
    <div className="household-stack">
      <Card title="90-day cash forecast">
        <div style={{ marginBottom: 8, color: theme.pageTextLight }}>
          <Trans>Lowest point </Trans>
          {low ? `${low.date} · ${formatMoney(low.balance)}` : '—'}
          {low && low.balance < 0 ? (
            <>
              {' '}
              · <Trans>Below zero</Trans>
            </>
          ) : null}
        </div>
        <LineChart
          accent={accent}
          series={points.map(point => ({
            label: point.date,
            value: point.balance,
          }))}
        />
        <p>
          <button
            type="button"
            className="household-text-link"
            onClick={() => navigate('/overview/whatif')}
          >
            <Trans>Open what-if</Trans>
          </button>
        </p>
      </Card>
      <Card title={t('Projected balances')}>
        {points
          .filter((_, index) => index % 7 === 0 || index === points.length - 1)
          .map(point => (
            <div
              key={point.date}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '6px 0',
              }}
            >
              <span>{point.date}</span>
              <span>{formatMoney(point.balance)}</span>
            </div>
          ))}
      </Card>
    </div>
  );
}
