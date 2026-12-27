import { Trans, useTranslation } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import { formatMoney } from '@actual-app/household';

type Point = { label: string; value: number; display?: string };

export function LineChart({
  series,
  secondary,
  accent,
  onSelect,
}: {
  series: Point[];
  secondary?: Point[];
  accent: string;
  onSelect?: (label: string) => void;
}) {
  const { t } = useTranslation();
  const width = 640;
  const height = 200;
  const pad = 16;
  const padLeft = 16;
  const values = [...series, ...(secondary ?? [])].map(point => point.value);
  const rawMin = values.length ? Math.min(...values) : 0;
  const rawMax = values.length ? Math.max(...values) : 0;
  const padValue = Math.max(100, (rawMax - rawMin) * 0.12);
  const min = rawMin - padValue;
  const max = rawMax + padValue;
  const span = max - min || 1;

  const toPath = (points: Point[]) =>
    points
      .map((point, index) => {
        const x =
          padLeft +
          (index / Math.max(1, points.length - 1)) * (width - padLeft - pad);
        const y =
          height - pad - ((point.value - min) / span) * (height - pad * 2);
        return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  const caption = {
    display: 'flex',
    justifyContent: 'space-between',
    color: theme.pageTextLight,
    fontSize: 12,
    fontVariantNumeric: 'tabular-nums',
  } as const;

  return (
    <div>
      <div style={caption}>
        <span>
          <Trans>High</Trans> {formatMoney(rawMax)}
        </span>
        <span>
          <Trans>Low</Trans> {formatMoney(rawMin)}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={t('Trend chart')}
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        <path
          d={toPath(series)}
          fill="none"
          stroke={accent}
          strokeWidth="2.5"
        />
        {secondary && (
          <path
            d={toPath(secondary)}
            fill="none"
            stroke={theme.pageTextLight}
            strokeWidth="2"
            strokeDasharray="5 4"
          />
        )}
        {series.map((point, index) => {
          const x =
            padLeft +
            (index / Math.max(1, series.length - 1)) * (width - padLeft - pad);
          const y =
            height - pad - ((point.value - min) / span) * (height - pad * 2);
          return (
            <circle
              key={point.label + index}
              cx={x}
              cy={y}
              r="4"
              fill={accent}
              style={{ cursor: onSelect ? 'pointer' : 'default' }}
              onClick={() => onSelect?.(point.label)}
            >
              <title>{`${point.label}: ${point.display ?? formatMoney(point.value)}`}</title>
            </circle>
          );
        })}
      </svg>
      <div style={caption}>
        <span>{series[0]?.label ?? ''}</span>
        <span>{series.length > 1 ? series[series.length - 1].label : ''}</span>
      </div>
    </div>
  );
}

export function BarChart({
  bars,
  accent,
  onSelect,
}: {
  bars: Point[];
  accent: string;
  onSelect?: (label: string) => void;
}) {
  const max = Math.max(1, ...bars.map(bar => bar.value));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {bars.map(bar => (
        <button
          key={bar.label}
          type="button"
          onClick={() => onSelect?.(bar.label)}
          style={{
            display: 'grid',
            gridTemplateColumns: '120px 1fr auto',
            gap: 10,
            alignItems: 'center',
            background: 'transparent',
            border: 0,
            padding: 0,
            color: theme.pageText,
            cursor: onSelect ? 'pointer' : 'default',
            textAlign: 'left',
            font: 'inherit',
          }}
        >
          <span style={{ color: theme.pageTextLight, fontSize: 13 }}>
            {bar.label}
          </span>
          <span
            style={{
              height: 10,
              borderRadius: 99,
              background: theme.pillBackground,
              overflow: 'hidden',
            }}
          >
            <span
              style={{
                display: 'block',
                width: `${(bar.value / max) * 100}%`,
                height: '100%',
                background: accent,
                borderRadius: 99,
              }}
            />
          </span>
          <span style={{ fontVariantNumeric: 'tabular-nums', fontSize: 13 }}>
            {bar.display ?? formatMoney(bar.value)}
          </span>
        </button>
      ))}
    </div>
  );
}
