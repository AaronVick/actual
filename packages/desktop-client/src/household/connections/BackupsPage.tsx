import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import type { Books } from '@actual-app/household';

import { Card, ghostButton } from '#household/foundation/components';

export function BackupsPage({ books }: { books: Books }) {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  return (
    <Card title={t('Backups')}>
      <p style={{ color: theme.pageTextLight }}>
        Download an encrypted copy of the open book. Actual's own export is
        still available from settings. The Mac setup script takes the nightly
        SQLite snapshots.
      </p>
      <input
        type="password"
        value={password}
        onChange={event => setPassword(event.target.value)}
        placeholder={t('Backup password')}
        style={{ padding: 8, marginRight: 8 }}
      />
      <button
        type="button"
        style={ghostButton}
        onClick={async () => {
          if (!password) {
            setMessage('Choose a password first.');
            return;
          }
          const { sealBackup, backupName } =
            await import('@actual-app/household');
          const sealed = await sealBackup(JSON.stringify(books), password);
          const blob = new Blob([JSON.stringify(sealed)], {
            type: 'application/json',
          });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = backupName(books.entity, new Date().toISOString());
          link.click();
          URL.revokeObjectURL(url);
          setMessage('Encrypted backup downloaded.');
        }}
      >
        <Trans>Download encrypted backup</Trans>
      </button>
      {message && <div style={{ marginTop: 8 }}>{message}</div>}
    </Card>
  );
}
