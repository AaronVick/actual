import { useEffect, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import {
  combinedNetWorth,
  formatMoney,
  netWorth,
  sampleBooks,
} from '@actual-app/household';
import type { Books } from '@actual-app/household';

import { loadBudget } from '#budgetfiles/budgetfilesSlice';
import { LineChart } from '#household/foundation/charts';
import { Card, Metric } from '#household/foundation/components';
import {
  findEntityBudget,
  loadOpenBooks,
} from '#household/foundation/loadLiveBooks';
import { useDispatch } from '#redux';

export function CombinedPage({
  accent,
  demo,
  current,
}: {
  accent: string;
  demo: boolean;
  current: Books;
}) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [personal, setPersonal] = useState<Books | null>(
    demo ? sampleBooks('personal') : null,
  );
  const [business, setBusiness] = useState<Books | null>(
    demo ? sampleBooks('aaronvick') : null,
  );
  const [error, setError] = useState('');

  useEffect(() => {
    if (demo) {
      setPersonal(sampleBooks('personal'));
      setBusiness(sampleBooks('aaronvick'));
      setError('');
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const personalFile = await findEntityBudget('personal');
        const businessFile = await findEntityBudget('aaronvick');
        if (!personalFile || !businessFile) {
          if (!cancelled) {
            setError(
              'Create Actual files named Personal and AaronVick to see the combined total.',
            );
          }
          return;
        }
        await dispatch(loadBudget({ id: personalFile.id }));
        const personalBooks = await loadOpenBooks(
          'personal',
          personalFile.name,
        );
        await dispatch(loadBudget({ id: businessFile.id }));
        const businessBooks = await loadOpenBooks(
          'aaronvick',
          businessFile.name,
        );
        const restore = await findEntityBudget(current.entity);
        if (restore) {
          await dispatch(loadBudget({ id: restore.id }));
        }
        if (!cancelled) {
          setPersonal(personalBooks);
          setBusiness(businessBooks);
          setError('');
        }
      } catch (caught) {
        if (!cancelled) {
          setError(
            caught instanceof Error
              ? caught.message
              : 'Could not read both books',
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [demo, current.entity, dispatch]);

  if (error) {
    return (
      <Card title={t('Combined net worth')}>
        <p>{error}</p>
      </Card>
    );
  }
  if (!personal || !business) {
    return (
      <Card title={t('Combined net worth')}>
        <p style={{ color: theme.pageTextLight }}>
          Reading Personal and AaronVick without mixing the books.
        </p>
      </Card>
    );
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Metric
        label={t('Combined net worth')}
        value={formatMoney(combinedNetWorth(personal, business))}
      />
      <Card title={t('Read-only split')}>
        <div>
          <Trans>Personal </Trans>
          {formatMoney(netWorth(personal))}
        </div>
        <div>
          <Trans>AaronVick </Trans>
          {formatMoney(netWorth(business))}
        </div>
        <p style={{ color: theme.pageTextLight }}>
          The books stay separate. This view only adds the two net-worth totals.
        </p>
        <LineChart
          accent={accent}
          series={personal.netWorthHistory.map((point, index) => ({
            label: point.date,
            value: point.value + (business.netWorthHistory[index]?.value ?? 0),
          }))}
        />
      </Card>
    </div>
  );
}
