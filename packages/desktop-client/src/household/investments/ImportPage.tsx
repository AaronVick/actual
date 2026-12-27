import { useState } from 'react';
import { Trans } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import { entityById, parseCsv, parseHoldingsCsv } from '@actual-app/household';
import type { Books, EntityId, Holding } from '@actual-app/household';

import { Card, ghostButton } from '#household/foundation/components';

export function ImportPage({
  books,
  demo,
  entity,
  onImport,
  onHoldings,
}: {
  books: Books;
  demo: boolean;
  entity: EntityId;
  onImport: (rows: ReturnType<typeof parseCsv>) => {
    accepted: unknown[];
    skipped: unknown[];
  };
  onHoldings: (holdings: Holding[]) => Promise<void>;
}) {
  const [text, setText] = useState(
    'date,payee,amount\n2026-12-08,Netflix,-17.99\n2026-12-26,New Cafe,-12.50',
  );
  const [holdingsText, setHoldingsText] = useState(
    entity === 'personal'
      ? 'symbol,name,shares,price,assetClass\nNM,NorthWestern Mutual policy,1,1800.00,Policy\n'
      : 'symbol,name,shares,price,assetClass\nFXAIX,Fidelity Investments,1,1000.00,Account\n',
  );
  const [message, setMessage] = useState('');
  const [holdingsMessage, setHoldingsMessage] = useState('');
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Card title="CSV import">
        <p style={{ color: theme.pageTextLight }}>
          OFX and QFX stay on Actual's importer. This path is for a quick CSV
          with duplicate checks against {books.name}.
          {!demo &&
            ' Live books keep imported rows in this view only. Use Actual import to write them into the budget file.'}
        </p>
        <textarea
          value={text}
          onChange={event => setText(event.target.value)}
          rows={6}
          style={{ width: '100%', padding: 8 }}
        />
        <button
          type="button"
          style={{ ...ghostButton, marginTop: 8 }}
          onClick={() => {
            const result = onImport(parseCsv(text));
            setMessage(
              `Imported ${result.accepted.length}, skipped ${result.skipped.length} duplicates.`,
            );
          }}
        >
          <Trans>Import and skip duplicates</Trans>
        </button>
        {message && <div style={{ marginTop: 8 }}>{message}</div>}
      </Card>
      <Card title="Holdings CSV">
        <p style={{ color: theme.pageTextLight }}>
          Use this when a brokerage or policy sync only has a balance, or when
          SimpleFIN cannot connect. Rows stay on {entityById(entity).name}.
        </p>
        <textarea
          value={holdingsText}
          onChange={event => setHoldingsText(event.target.value)}
          rows={5}
          style={{ width: '100%', padding: 8 }}
        />
        <button
          type="button"
          style={{ ...ghostButton, marginTop: 8 }}
          onClick={() => {
            void onHoldings(parseHoldingsCsv(holdingsText))
              .then(() => {
                setHoldingsMessage('Holdings added to this book.');
              })
              .catch(error => {
                setHoldingsMessage(
                  error instanceof Error
                    ? error.message
                    : 'Could not import those holdings.',
                );
              });
          }}
        >
          <Trans>Import holdings</Trans>
        </button>
        {holdingsMessage && (
          <div style={{ marginTop: 8 }}>{holdingsMessage}</div>
        )}
      </Card>
    </div>
  );
}
