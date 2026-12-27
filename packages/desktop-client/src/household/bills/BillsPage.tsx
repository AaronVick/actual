import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import {
  detectSubscriptions,
  expandSchedules,
  formatMoney,
  monthGrid,
  upcoming,
} from '@actual-app/household';
import type { Books } from '@actual-app/household';

import { Card, Empty } from '#household/foundation/components';

export function ComingUpCard({ books }: { books: Books }) {
  const { t } = useTranslation();
  const [openId, setOpenId] = useState<string | null>(null);
  const horizon = `${Number(books.asOf.slice(0, 4)) + 1}-12-31`;
  const items = upcoming(
    expandSchedules(books.schedules, books.asOf, horizon),
    books.asOf,
    45,
  );
  const open = items.find(item => item.id === openId) ?? null;
  if (items.length === 0) {
    return (
      <Card title={t('Coming up')}>
        <Empty
          title={t('Nothing scheduled')}
          detail="Bills and deposits land on the calendar."
        />
      </Card>
    );
  }
  return (
    <Card title={t('Coming up')}>
      {items.map(bill => (
        <button
          key={bill.id}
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
          onClick={() => setOpenId(bill.id)}
        >
          <span>
            {bill.date} · {bill.name} ·{' '}
            {bill.amount >= 0 ? t('Deposit') : t('Bill')}
            {bill.date < books.asOf ? (
              <>
                {' '}
                · <Trans>Past due</Trans>
              </>
            ) : null}
          </span>
          <span>{formatMoney(bill.amount)}</span>
        </button>
      ))}
      {open && (
        <div style={{ marginTop: 12 }}>
          <div style={{ fontWeight: 650 }}>{open.name}</div>
          <div>
            <Trans>Amount </Trans>
            {formatMoney(open.amount)}
          </div>
          <div>
            <Trans>Next date </Trans>
            {open.date}
          </div>
        </div>
      )}
    </Card>
  );
}

export function CalendarPage({
  books,
  accent,
}: {
  books: Books;
  accent: string;
}) {
  const [selected, setSelected] = useState(books.asOf);
  const [month, setMonth] = useState(books.asOf.slice(0, 7));
  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5, 7));
  const monthStart = `${month}-01`;
  const monthEnd = `${month}-31`;
  const events = expandSchedules(books.schedules, monthStart, monthEnd);
  const grid = monthGrid(year, monthNumber);
  const dayEvents = events.filter(event => event.date === selected);
  const monthLabel = new Date(`${month}-01T00:00:00Z`).toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  function shiftMonth(delta: number) {
    const next = new Date(Date.UTC(year, monthNumber - 1 + delta, 1));
    const nextMonth = next.toISOString().slice(0, 7);
    setMonth(nextMonth);
    setSelected(`${nextMonth}-01`);
  }
  return (
    <div
      className="household-split"
      style={{ display: 'grid', gridTemplateColumns: '1.4fr 0.8fr', gap: 12 }}
    >
      <Card title={monthLabel}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
          <button
            type="button"
            className="household-choice"
            onClick={() => shiftMonth(-1)}
          >
            <Trans>Previous month</Trans>
          </button>
          <button
            type="button"
            className="household-choice"
            onClick={() => shiftMonth(1)}
          >
            <Trans>Next month</Trans>
          </button>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, 1fr)',
            gap: 6,
          }}
        >
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
            <div key={day} style={{ fontSize: 12, color: theme.pageTextLight }}>
              {day}
            </div>
          ))}
          {grid.map((date, index) => {
            const marks = date
              ? events.filter(event => event.date === date)
              : [];
            return (
              <button
                key={date ?? `empty-${index}`}
                type="button"
                disabled={!date}
                onClick={() => date && setSelected(date)}
                style={{
                  minHeight: 64,
                  borderRadius: 10,
                  border: `1px solid ${selected === date ? accent : theme.tableBorder}`,
                  background: theme.cardBackground,
                  color: theme.pageText,
                  textAlign: 'left',
                  padding: 6,
                  cursor: date ? 'pointer' : 'default',
                }}
              >
                <div>{date ? Number(date.slice(8)) : ''}</div>
                {marks.slice(0, 2).map(mark => (
                  <div
                    key={mark.id}
                    style={{ fontSize: 11, color: theme.pageText }}
                  >
                    {mark.name} {formatMoney(mark.amount)}
                  </div>
                ))}
              </button>
            );
          })}
        </div>
      </Card>
      <Card title={selected}>
        {dayEvents.length === 0 ? (
          <Empty
            title="A quiet day"
            detail="Scheduled bills and paydays show on the days they land."
          />
        ) : (
          dayEvents.map(event => (
            <div
              key={event.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '6px 0',
              }}
            >
              <span>{event.name}</span>
              <span>{formatMoney(event.amount)}</span>
            </div>
          ))
        )}
      </Card>
    </div>
  );
}

export function SubscriptionsPage({ books }: { books: Books }) {
  const { t } = useTranslation();
  const items = detectSubscriptions(books.transactions);
  if (items.length === 0) {
    return (
      <Card title={t('Subscriptions')}>
        <Empty
          title={t('No recurring charges yet')}
          detail="Three months of the same payee is enough to spot one."
        />
      </Card>
    );
  }
  return (
    <Card title={t('Subscriptions')}>
      {items.map(item => (
        <div
          key={item.payee}
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr auto auto',
            gap: 12,
            padding: '10px 0',
            borderBottom: `1px solid ${theme.tableBorder}`,
          }}
        >
          <div>
            <div style={{ fontWeight: 650 }}>{item.payee}</div>
            <div style={{ color: theme.pageTextLight, fontSize: 13 }}>
              <Trans>Last charge </Trans>
              {item.lastDate}
              {item.priceChanged ? ' · price changed' : ''}
            </div>
          </div>
          <div>{formatMoney(item.monthly)}/mo</div>
          <div>{formatMoney(item.annual)}/yr</div>
        </div>
      ))}
    </Card>
  );
}

export function BillsPage({ books, accent }: { books: Books; accent: string }) {
  return (
    <div className="household-stack">
      <ComingUpCard books={books} />
      <CalendarPage books={books} accent={accent} />
      <SubscriptionsPage books={books} />
    </div>
  );
}
