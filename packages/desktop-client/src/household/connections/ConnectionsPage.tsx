import { useTranslation } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import {
  connectionsFor,
  entityById,
  mixedAccounts,
} from '@actual-app/household';
import type { Books, EntityId } from '@actual-app/household';

import { Card } from '#household/foundation/components';

export function ConnectionsPage({
  books,
  entity,
}: {
  books: Books | null;
  entity: EntityId;
}) {
  const { t } = useTranslation();
  const mixed = mixedAccounts(
    (books?.accounts ?? []).map(account => account.name),
    entity,
  );
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Card title={`${entityById(entity).name} connections`}>
        <p style={{ color: theme.pageTextLight }}>
          SimpleFIN Bridge is the main path. A SimpleFIN token can see every
          account. This book only lists the institutions that belong to{' '}
          {entityById(entity).name}. Setup links only those institutions into
          this budget. Tokens, passwords, and bank access details stay on this
          computer and are not shown here. Backups and helpers stay on this Mac
          unless a backup destination or the Anthropic key file was set up
          separately.
        </p>
        {connectionsFor(entity).map(connection => (
          <div
            key={connection.institution}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 12,
              padding: '8px 0',
              borderBottom: `1px solid ${theme.tableBorder}`,
            }}
          >
            <span>{connection.institution}</span>
            <span style={{ color: theme.pageTextLight }}>
              {connection.method === 'simplefin'
                ? t('SimpleFIN Bridge')
                : connection.method}
              {connection.fallback === 'holdings-csv'
                ? ' · holdings CSV fallback'
                : connection.fallback === 'mercury-api'
                  ? ' · Mercury read-only API fallback'
                  : ' · OFX, QFX, or CSV fallback'}
            </span>
          </div>
        ))}
      </Card>
      {mixed.length > 0 && (
        <Card title={t('Accounts on the wrong book')}>
          <p>
            {mixed.join(', ')} {mixed.length === 1 ? 'belongs' : 'belong'} to
            the other book. Move {mixed.length === 1 ? 'it' : 'them'} before the
            next sync so Personal and AaronVick stay separate.
          </p>
        </Card>
      )}
    </div>
  );
}
