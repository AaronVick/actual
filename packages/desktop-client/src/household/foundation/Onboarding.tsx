import { Trans } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import { entityById } from '@actual-app/household';
import type { EntityId } from '@actual-app/household';

import { ghostButton } from './components';

export function Onboarding({
  accent,
  onDone,
}: {
  accent: string;
  onDone: (entity: EntityId) => void;
}) {
  return (
    <div
      style={{
        minHeight: '100%',
        display: 'grid',
        placeItems: 'center',
        padding: 24,
        background: theme.pageBackground,
        color: theme.pageText,
      }}
    >
      <div
        style={{
          width: 'min(560px, 100%)',
          background: theme.cardBackground,
          borderRadius: 20,
          padding: 28,
          border: `1px solid ${theme.tableBorder}`,
          boxShadow: `0 16px 40px ${theme.cardShadow}`,
        }}
      >
        <div
          style={{
            color: accent,
            fontWeight: 700,
            letterSpacing: '0.08em',
            fontSize: 12,
          }}
        >
          WELCOME
        </div>
        <h1 style={{ margin: '8px 0 8px', fontSize: 32 }}>
          Two books. One clear view.
        </h1>
        <p style={{ color: theme.pageTextLight, lineHeight: 1.5 }}>
          Personal holds everyday money. AaronVick holds the company. They stay
          separate, and you can still see a combined net worth when you want it.
          These screens read the open Personal and AaronVick budget files.
          Sample data stays available as a demo.
        </p>
        <div
          style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}
        >
          <button
            type="button"
            onClick={() => onDone('personal')}
            style={{
              ...ghostButton,
              background: entityById('personal').accent,
              color: theme.buttonPrimaryText,
              borderColor: entityById('personal').accent,
            }}
          >
            <Trans>Start with Personal</Trans>
          </button>
          <button
            type="button"
            onClick={() => onDone('aaronvick')}
            style={{
              ...ghostButton,
              background: entityById('aaronvick').accent,
              color: theme.buttonPrimaryText,
              borderColor: entityById('aaronvick').accent,
            }}
          >
            <Trans>Start with AaronVick</Trans>
          </button>
        </div>
      </div>
    </div>
  );
}
