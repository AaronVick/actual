import { Trans, useTranslation } from 'react-i18next';

import {
  accountantCsv,
  cashFlow,
  formatMoney,
  ownerTransfers,
  profitAndLoss,
  taxReport,
} from '@actual-app/household';
import type { Books, EntityId } from '@actual-app/household';

import {
  Card,
  Empty,
  ghostButton,
  Metric,
} from '#household/foundation/components';

export function BusinessPage({
  entity,
  books,
}: {
  entity: EntityId;
  books: Books;
}) {
  const { t } = useTranslation();
  if (entity !== 'aaronvick') {
    return (
      <Card title={t('AaronVick')}>
        <Empty
          title={t('Switch to AaronVick')}
          detail="Company profit, tax tags, and owner transfers stay on the AaronVick book."
        />
      </Card>
    );
  }
  const monthKey = books.asOf.slice(0, 7);
  const yearKey = books.asOf.slice(0, 4);
  const month = profitAndLoss(books, monthKey);
  const year = profitAndLoss(books, yearKey);
  const flow = cashFlow(books, yearKey);
  const tax = taxReport(books, yearKey);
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
        <Metric label={t('This month net')} value={formatMoney(month.net)} />
        <Metric label={`${yearKey} net`} value={formatMoney(year.net)} />
        <Metric label={`${yearKey} cash flow`} value={formatMoney(flow.net)} />
      </div>
      <Card title={t('This month profit and loss')}>
        {month.lines.map(line => (
          <div
            key={line.category}
            style={{ display: 'flex', justifyContent: 'space-between' }}
          >
            <span>{line.category}</span>
            <span>{formatMoney(line.amount)}</span>
          </div>
        ))}
      </Card>
      <Card title={t('Owner transfers')}>
        {ownerTransfers(books).map(transfer => (
          <div key={transfer.id}>
            {transfer.date} · {transfer.direction} ·{' '}
            {formatMoney(transfer.amount)}
          </div>
        ))}
      </Card>
      <Card title={t('Tax-deductible {{year}}', { year: yearKey })}>
        <div>
          <Trans>Deductible expenses </Trans>
          {formatMoney(tax.deductible)}
        </div>
        <button
          type="button"
          style={{ ...ghostButton, marginTop: 8 }}
          onClick={() => {
            const blob = new Blob([accountantCsv(books, yearKey)], {
              type: 'text/csv',
            });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `aaronvick-${yearKey}.csv`;
            link.click();
            URL.revokeObjectURL(url);
          }}
        >
          Download accountant CSV
        </button>
      </Card>
    </div>
  );
}
