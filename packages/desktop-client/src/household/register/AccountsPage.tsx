import { useMemo, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import type { Account, Books } from '@actual-app/household';

import { Amount, EmptyNote, Panel } from '#household/foundation/components';

const KIND_LABEL: Record<Account['kind'], string> = {
  checking: 'Checking',
  savings: 'Savings',
  credit: 'Credit',
  investment: 'Investments',
  loan: 'Loans',
};

function registerRows(books: Books, accountId: string) {
  const rows = books.transactions
    .filter(transaction => transaction.accountId === accountId)
    .slice()
    .sort(
      (left, right) =>
        left.date.localeCompare(right.date) || left.id.localeCompare(right.id),
    );
  const account = books.accounts.find(item => item.id === accountId);
  const movement = rows.reduce((total, row) => total + row.amount, 0);
  let balance = (account?.balance ?? 0) - movement;
  return rows
    .map(row => {
      balance += row.amount;
      return { ...row, balance };
    })
    .reverse();
}

export function AccountsPage({
  books,
  initialAccountId,
}: {
  books: Books;
  initialAccountId?: string | null;
}) {
  const { t } = useTranslation();
  const [accountId, setAccountId] = useState(
    initialAccountId &&
      books.accounts.some(account => account.id === initialAccountId)
      ? initialAccountId
      : (books.accounts[0]?.id ?? ''),
  );
  const [query, setQuery] = useState('');
  const groups = useMemo(() => {
    const order: Account['kind'][] = [
      'checking',
      'savings',
      'credit',
      'investment',
      'loan',
    ];
    return order
      .map(kind => ({
        kind,
        accounts: books.accounts.filter(account => account.kind === kind),
      }))
      .filter(group => group.accounts.length > 0);
  }, [books.accounts]);
  const selected = books.accounts.find(account => account.id === accountId);
  const rows = registerRows(books, accountId).filter(row => {
    const haystack = `${row.payee} ${row.category} ${row.notes}`.toLowerCase();
    return haystack.includes(query.trim().toLowerCase());
  });

  return (
    <div className="household-accounts">
      <Panel title={t('Accounts')}>
        {groups.length === 0 ? (
          <EmptyNote>
            <Trans>No accounts in this book yet.</Trans>
          </EmptyNote>
        ) : (
          groups.map(group => (
            <div key={group.kind}>
              <div className="household-row">
                <strong>{KIND_LABEL[group.kind]}</strong>
                <Amount
                  value={group.accounts.reduce(
                    (total, account) => total + account.balance,
                    0,
                  )}
                />
              </div>
              {group.accounts.map(account => (
                <button
                  key={account.id}
                  type="button"
                  className="household-account-button"
                  aria-pressed={account.id === accountId}
                  onClick={() => setAccountId(account.id)}
                >
                  <span
                    className="household-row"
                    style={{ border: 0, padding: 0 }}
                  >
                    <span>{account.name}</span>
                    <Amount value={account.balance} />
                  </span>
                </button>
              ))}
            </div>
          ))
        )}
      </Panel>

      <Panel title={selected ? selected.name : t('Register')}>
        {!selected ? (
          <EmptyNote>
            <Trans>Choose an account to open its register.</Trans>
          </EmptyNote>
        ) : (
          <>
            <div className="household-row">
              <span>
                <Trans>Current balance</Trans>
              </span>
              <Amount value={selected.balance} />
            </div>
            <label>
              <Trans>Search this register</Trans>
              <input
                className="household-field"
                value={query}
                placeholder={t('Payee, category, or notes')}
                onChange={event => setQuery(event.target.value)}
              />
            </label>
            {rows.length === 0 ? (
              <EmptyNote>
                {query ? (
                  <Trans>No transactions match that search.</Trans>
                ) : (
                  <Trans>This account has no transactions yet.</Trans>
                )}
              </EmptyNote>
            ) : (
              <table className="household-register">
                <thead>
                  <tr>
                    <th>
                      <Trans>Date</Trans>
                    </th>
                    <th>
                      <Trans>Payee</Trans>
                    </th>
                    <th>
                      <Trans>Category</Trans>
                    </th>
                    <th className="num">
                      <Trans>Payment or deposit</Trans>
                    </th>
                    <th className="num">
                      <Trans>Balance</Trans>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(row => (
                    <tr key={row.id}>
                      <td>{row.date}</td>
                      <td>{row.payee}</td>
                      <td>{row.category || t('Uncategorized')}</td>
                      <td className="num">
                        <Amount value={row.amount} />
                      </td>
                      <td className="num">
                        <Amount value={row.balance} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
      </Panel>
    </div>
  );
}
