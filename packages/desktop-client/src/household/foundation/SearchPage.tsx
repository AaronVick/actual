import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import { formatMoney, searchTransactions } from '@actual-app/household';
import type { Books, Receipt } from '@actual-app/household';

import { Card, Empty, ghostButton } from './components';

export function SearchPage({
  books,
  receipts,
  onAttach,
  onRecategorize,
}: {
  books: Books;
  receipts: Receipt[];
  onAttach: (transactionId: string, filename: string) => void;
  onRecategorize: (payee: string, category: string) => void;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [tag, setTag] = useState('');
  const rows = searchTransactions(books.transactions, {
    text,
    tag: tag || undefined,
  });
  return (
    <Card title={t('Search')}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <input
          value={text}
          onChange={event => setText(event.target.value)}
          placeholder={t('Payee, note, category, tag')}
          style={{ flex: 1, padding: 8 }}
        />
        <input
          value={tag}
          onChange={event => setTag(event.target.value)}
          placeholder={t('Tag')}
          style={{ padding: 8 }}
        />
      </div>
      {rows.length === 0 ? (
        <Empty
          title={t('No matches')}
          detail="Try a payee, a tag, or a shorter phrase."
        />
      ) : (
        rows.slice(0, 40).map(transaction => (
          <div
            key={transaction.id}
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr auto',
              gap: 8,
              padding: '8px 0',
              borderBottom: `1px solid ${theme.tableBorder}`,
            }}
          >
            <div>
              <div>
                {transaction.date} · {transaction.payee}
              </div>
              <div style={{ color: theme.pageTextLight, fontSize: 13 }}>
                {transaction.category}
                {transaction.tags.length
                  ? ` · ${transaction.tags.join(', ')}`
                  : ''}
                {receipts.some(
                  receipt => receipt.transactionId === transaction.id,
                )
                  ? ' · receipt attached'
                  : ''}
              </div>
            </div>
            <div
              className="household-actions"
              style={{ display: 'flex', gap: 6, alignItems: 'center' }}
            >
              <span>{formatMoney(transaction.amount)}</span>
              <button
                type="button"
                style={ghostButton}
                onClick={() =>
                  onRecategorize(transaction.payee, transaction.category)
                }
              >
                <Trans>Learn</Trans>
              </button>
              <label style={{ ...ghostButton, display: 'inline-block' }}>
                <Trans>Receipt</Trans>
                <input
                  type="file"
                  hidden
                  onChange={event => {
                    const file = event.target.files?.[0];
                    if (file) onAttach(transaction.id, file.name);
                  }}
                />
              </label>
            </div>
          </div>
        ))
      )}
    </Card>
  );
}
