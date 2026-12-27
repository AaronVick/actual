import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import { formatMoney, runWhatIf } from '@actual-app/household';
import type { Books } from '@actual-app/household';

import { LineChart } from '#household/foundation/charts';
import { Card, Metric } from '#household/foundation/components';

export function WhatIfPage({
  books,
  accent,
}: {
  books: Books;
  accent: string;
}) {
  const { t } = useTranslation();
  const [purchase, setPurchase] = useState(0);
  const [cancel, setCancel] = useState('');
  const [extraSavings, setExtraSavings] = useState(0);
  const [extraDebt, setExtraDebt] = useState(0);
  const result = runWhatIf(books, {
    purchase: purchase || undefined,
    cancelPayee: cancel || undefined,
    extraSavings: extraSavings || undefined,
    extraDebtPayment: extraDebt || undefined,
  });
  const sample = (points: typeof result.baseline) =>
    points.map(point => ({
      label: point.date,
      value: point.balance,
    }));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Card title={t('Scenario')}>
        <div
          className="household-form"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
            gap: 10,
          }}
        >
          <label>
            <Trans>Purchase</Trans>
            <input
              type="number"
              value={purchase / 100}
              className="household-field"
              min={0}
              onChange={event =>
                setPurchase(
                  Math.max(0, Math.round(Number(event.target.value) * 100)),
                )
              }
            />
          </label>
          <label>
            <Trans>Cancel</Trans>
            <select
              className="household-field"
              value={cancel}
              onChange={event => setCancel(event.target.value)}
            >
              <option value="">
                <Trans>None</Trans>
              </option>
              <option value={t('Netflix')}>
                <Trans>Netflix</Trans>
              </option>
              <option value={t('Spotify')}>
                <Trans>Spotify</Trans>
              </option>
              <option value={t('Cloud Host')}>
                <Trans>Cloud Host</Trans>
              </option>
            </select>
          </label>
          <label>
            <Trans>Extra savings</Trans>
            <input
              type="number"
              value={extraSavings / 100}
              className="household-field"
              min={0}
              onChange={event =>
                setExtraSavings(
                  Math.max(0, Math.round(Number(event.target.value) * 100)),
                )
              }
            />
          </label>
          <label>
            <Trans>Extra debt payment / mo</Trans>
            <input
              type="number"
              value={extraDebt / 100}
              className="household-field"
              min={0}
              onChange={event =>
                setExtraDebt(
                  Math.max(0, Math.round(Number(event.target.value) * 100)),
                )
              }
            />
          </label>
        </div>
      </Card>
      <div
        className="household-metrics"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 12,
        }}
      >
        <Metric
          label={t('Scenario vs baseline')}
          value={formatMoney(result.delta)}
        />
        <Metric
          label={t('Savings rate')}
          value={`${Math.round(result.savingsRate * 100)}%`}
        />
        <Metric
          label={t('Emergency fund')}
          value={`${result.emergencyMonths.toFixed(1)} mo`}
        />
      </div>
      <Card title={t('Baseline and scenario')}>
        <LineChart
          accent={accent}
          series={sample(result.scenario)}
          secondary={sample(result.baseline)}
        />
        <div style={{ color: theme.pageTextLight, fontSize: 13 }}>
          Solid line is the scenario. Dashed line is the baseline.
        </div>
      </Card>
    </div>
  );
}
