import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import { learnFromEdit } from '@actual-app/household';
import type { CategoryRule } from '@actual-app/household';

import { Card, ghostButton } from '#household/foundation/components';

export function RulesPage({
  rules,
  setRules,
}: {
  rules: CategoryRule[];
  setRules: (rules: CategoryRule[]) => void;
}) {
  const { t } = useTranslation();
  const [contains, setContains] = useState('');
  const [category, setCategory] = useState('');
  return (
    <Card title={t('Category rules')}>
      <p style={{ color: theme.pageTextLight }}>
        Actual already has rules. These suggestions learn when you correct a
        payee, and you can add one by hand.
      </p>
      {rules.map(rule => (
        <div key={rule.id} style={{ padding: '6px 0' }}>
          If payee contains "{rule.contains}", use {rule.category}
          {rule.learned ? ' · learned' : ''}
        </div>
      ))}
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        <input
          value={contains}
          onChange={event => setContains(event.target.value)}
          placeholder={t('Payee contains')}
        />
        <input
          value={category}
          onChange={event => setCategory(event.target.value)}
          placeholder={t('Category')}
        />
        <button
          type="button"
          style={ghostButton}
          onClick={() => {
            if (!contains || !category) return;
            setRules(learnFromEdit(rules, contains, category));
            setContains('');
            setCategory('');
          }}
        >
          <Trans>Add rule</Trans>
        </button>
      </div>
    </Card>
  );
}
