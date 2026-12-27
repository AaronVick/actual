import { Trans, useTranslation } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import { formatMoney, goalProgress } from '@actual-app/household';
import type { Goal } from '@actual-app/household';

import { Card, Empty, ghostButton } from './components';

export function GoalsPage({
  goals,
  accent,
  onAdd,
}: {
  goals: Goal[];
  accent: string;
  onAdd: (goal: Goal, amount: number) => void;
}) {
  const { t } = useTranslation();
  if (goals.length === 0) {
    return (
      <Card title={t('Goals')}>
        <Empty
          title={t('No goals yet')}
          detail="Sinking funds keep a target and a monthly set-aside."
        />
      </Card>
    );
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {goals.map(goal => {
        const progress = goalProgress(goal);
        return (
          <Card key={goal.id} title={goal.name}>
            <div
              style={{
                height: 10,
                borderRadius: 99,
                background: theme.pillBackground,
              }}
            >
              <div
                style={{
                  width: `${progress.ratio * 100}%`,
                  height: '100%',
                  background: accent,
                  borderRadius: 99,
                }}
              />
            </div>
            <div style={{ marginTop: 8 }}>
              {formatMoney(goal.saved)} of {formatMoney(goal.target)}
              {progress.monthsLeft !== null
                ? ` · ${progress.monthsLeft} months left`
                : ''}
            </div>
            <button
              type="button"
              style={{ ...ghostButton, marginTop: 8 }}
              onClick={() => onAdd(goal, goal.monthly)}
            >
              <Trans>Add this month's set-aside</Trans>
            </button>
          </Card>
        );
      })}
    </div>
  );
}
