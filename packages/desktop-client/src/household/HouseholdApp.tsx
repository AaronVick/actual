import { useEffect, useMemo, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { NavLink, useParams } from 'react-router';

import { theme } from '@actual-app/components/theme';
import { send } from '@actual-app/core/platform/client/connection';
import {
  applyHoldings,
  assertConnectionEntity,
  collectAlerts,
  contribute,
  dedupeImport,
  ENTITIES,
  entityById,
  holdingValue,
  learnFromEdit,
  sampleBooks,
} from '@actual-app/household';
import type {
  Books,
  CategoryRule,
  EntityId,
  Holding,
  Receipt,
} from '@actual-app/household';

import { loadBudget } from '#budgetfiles/budgetfilesSlice';
import { useFeatureFlag } from '#hooks/useFeatureFlag';
import { useMetadataPref } from '#hooks/useMetadataPref';
import { useNavigate } from '#hooks/useNavigate';
import { useDispatch } from '#redux';
import { useTheme } from '#style/theme';

import { BillsPage, CalendarPage, SubscriptionsPage } from './bills/BillsPage';
import { BudgetPage } from './budgets/BudgetPage';
import { BackupsPage } from './connections/BackupsPage';
import { ConnectionsPage } from './connections/ConnectionsPage';
import { DebtPage } from './forecast/DebtPage';
import { ForecastPage } from './forecast/ForecastPage';
import { WhatIfPage } from './forecast/WhatIfPage';
import { Card, ghostButton } from './foundation/components';
import { GoalsPage } from './foundation/GoalsPage';
import { HomePage } from './foundation/HomePage';
import { findEntityBudget, loadOpenBooks } from './foundation/loadLiveBooks';
import { Onboarding } from './foundation/Onboarding';
import { SearchPage } from './foundation/SearchPage';
import './foundation/tokens.css';
import { HelpersPage } from './helpers/HelpersPage';
import { RulesPage } from './helpers/RulesPage';
import { ImportPage } from './investments/ImportPage';
import { InvestmentsPage } from './investments/InvestmentsPage';
import { AccountsPage } from './register/AccountsPage';
import { BusinessPage } from './reports/BusinessPage';
import { CombinedPage } from './reports/CombinedPage';
import { ReportsPage } from './reports/ReportsPage';

const PAGES = [
  ['dashboard', 'Home'],
  ['accounts', 'Accounts'],
  ['budget', 'Budget'],
  ['bills', 'Bills'],
  ['reports', 'Reports'],
  ['investments', 'Investments'],
  ['forecast', 'Forecast'],
  ['whatif', 'What-if'],
  ['helpers', 'Helpers'],
  ['connections', 'Connections'],
  ['calendar', 'Calendar'],
  ['subscriptions', 'Subscriptions'],
  ['debt', 'Debt'],
  ['goals', 'Goals'],
  ['search', 'Search'],
  ['business', 'AaronVick'],
  ['combined', 'Combined'],
  ['import', 'Import'],
  ['backups', 'Backups'],
  ['rules', 'Rules'],
] as const;

const PRIMARY_PAGES = new Set([
  'dashboard',
  'accounts',
  'budget',
  'bills',
  'reports',
  'investments',
  'forecast',
  'whatif',
  'helpers',
  'connections',
  'combined',
]);

type PageId = (typeof PAGES)[number][0];

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function HouseholdApp() {
  const { t } = useTranslation();
  const params = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [budgetName] = useMetadataPref('budgetName');
  const householdEnabled = useFeatureFlag('householdEnabled');
  const requestedPage =
    params.page === 'home'
      ? 'dashboard'
      : params.page === 'assistant'
        ? 'helpers'
        : params.page;
  const page = (
    PAGES.some(([id]) => id === requestedPage) ? requestedPage : 'dashboard'
  ) as PageId;
  const [entity, setEntity] = useState<EntityId>(
    () => (localStorage.getItem('household-entity') as EntityId) || 'personal',
  );
  const [onboarded, setOnboarded] = useState(
    () => localStorage.getItem('household-onboarded') === '1',
  );
  const [palette, setPalette] = useState(false);
  const [query, setQuery] = useState('');
  const [paletteIndex, setPaletteIndex] = useState(0);
  const [themePref, setThemePref] = useTheme();
  const [rules, setRules] = useState<CategoryRule[]>(() =>
    readJson('household-rules', [
      {
        id: 'r1',
        contains: 'Harbor Market',
        category: 'Groceries',
        learned: false,
      },
      {
        id: 'r2',
        contains: 'Cloud Host',
        category: 'Software',
        learned: false,
      },
    ]),
  );
  const [goalSaved, setGoalSaved] = useState<Record<string, number>>(() =>
    readJson('household-goals', {}),
  );
  const [receipts, setReceipts] = useState<Receipt[]>(() =>
    readJson('household-receipts', []),
  );
  const [extraTx, setExtraTx] = useState(() =>
    readJson<ReturnType<typeof sampleBooks>['transactions']>(
      `household-import-${entity}`,
      [],
    ),
  );
  const [extraHoldings, setExtraHoldings] = useState<Holding[]>(() =>
    readJson(`overview-holdings-${entity}`, []),
  );
  const [booksEpoch, setBooksEpoch] = useState(0);
  const [demo, setDemo] = useState(
    () => localStorage.getItem('overview-demo') === '1',
  );
  const [liveBooks, setLiveBooks] = useState<Books | null>(null);
  const [liveError, setLiveError] = useState('');
  const [loadingBooks, setLoadingBooks] = useState(true);
  const [trayOpen, setTrayOpen] = useState(false);

  const accent = entityById(entity).accent;
  const books = useMemo(() => {
    if (!demo) {
      if (!liveBooks) return null;
      return applyHoldings(
        {
          ...liveBooks,
          goals: liveBooks.goals.map(goal => ({
            ...goal,
            saved: goalSaved[goal.id] ?? goal.saved,
          })),
        },
        extraHoldings,
      );
    }
    const next = applyHoldings(sampleBooks(entity), extraHoldings);
    next.transactions = [...next.transactions, ...extraTx];
    next.goals = next.goals.map(goal => ({
      ...goal,
      saved: goalSaved[goal.id] ?? goal.saved,
    }));
    return next;
  }, [demo, liveBooks, entity, extraTx, extraHoldings, goalSaved]);

  useEffect(() => {
    localStorage.setItem('household-entity', entity);
    setExtraTx(readJson(`household-import-${entity}`, []));
    setExtraHoldings(readJson(`overview-holdings-${entity}`, []));
  }, [entity]);

  useEffect(() => {
    localStorage.setItem('overview-demo', demo ? '1' : '0');
    if (demo) {
      setLoadingBooks(false);
      setLiveError('');
      return;
    }
    let cancelled = false;
    setLoadingBooks(true);
    setLiveError('');
    void (async () => {
      try {
        const file = await findEntityBudget(entity);
        if (!file) {
          throw new Error(
            `No budget file named ${entityById(entity).name}. Open or create that file so this book stays separate.`,
          );
        }
        if (budgetName !== file.name) {
          await dispatch(loadBudget({ id: file.id }));
        }
        const next = await loadOpenBooks(entity, file.name);
        if (!cancelled) setLiveBooks(next);
      } catch (error) {
        if (!cancelled) {
          setLiveBooks(null);
          setLiveError(
            error instanceof Error
              ? error.message
              : 'Could not read the open budget',
          );
        }
      } finally {
        if (!cancelled) setLoadingBooks(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [demo, entity, budgetName, dispatch, booksEpoch]);

  useEffect(() => {
    localStorage.setItem('household-rules', JSON.stringify(rules));
  }, [rules]);

  useEffect(() => {
    localStorage.setItem('household-goals', JSON.stringify(goalSaved));
  }, [goalSaved]);

  useEffect(() => {
    localStorage.setItem('household-receipts', JSON.stringify(receipts));
  }, [receipts]);

  const paletteItems = useMemo(
    () => [
      ...PAGES.filter(([, label]) =>
        label.toLowerCase().includes(query.toLowerCase()),
      ).map(([id, label]) => ({
        id,
        label,
        run: () => {
          setPalette(false);
          setQuery('');
          setPaletteIndex(0);
          void navigate(`/overview/${id}`);
        },
      })),
      ...ENTITIES.filter(item =>
        `switch to ${item.name}`.toLowerCase().includes(query.toLowerCase()),
      ).map(item => ({
        id: `switch-${item.id}`,
        label: `Switch to ${item.name}`,
        run: () => {
          setEntity(item.id);
          setPalette(false);
          setQuery('');
          setPaletteIndex(0);
        },
      })),
    ],
    [navigate, query],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        event.stopPropagation();
        setPalette(open => !open);
        setQuery('');
        setPaletteIndex(0);
      }
      if (event.key === 'Escape') setPalette(false);
      if (!palette) return;
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setPaletteIndex(index =>
          paletteItems.length === 0 ? 0 : (index + 1) % paletteItems.length,
        );
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        setPaletteIndex(index =>
          paletteItems.length === 0
            ? 0
            : (index - 1 + paletteItems.length) % paletteItems.length,
        );
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        paletteItems[paletteIndex]?.run();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [palette, paletteIndex, paletteItems]);

  if (!householdEnabled) {
    return (
      <div style={{ padding: 24, color: theme.pageText }}>
        Overview pages are turned off in experimental settings.
      </div>
    );
  }

  if (!onboarded) {
    return (
      <Onboarding
        accent={accent}
        onDone={chosen => {
          setEntity(chosen);
          localStorage.setItem('household-onboarded', '1');
          setOnboarded(true);
          void navigate('/overview/dashboard');
        }}
      />
    );
  }

  return (
    <div
      className="household-root"
      style={{
        ['--entity-accent' as string]: accent,
        ['--money-bg' as string]: theme.pageBackground,
        ['--money-panel' as string]: theme.cardBackground,
        ['--money-text' as string]: theme.pageText,
        ['--money-muted' as string]:
          'color-mix(in srgb, var(--money-text) 78%, var(--money-bg))',
        ['--money-line' as string]: theme.tableBorder,
        ['--money-accent' as string]: accent,
      }}
    >
      <header className="household-header">
        <div>
          <div className="household-kicker">{entityById(entity).name}</div>
          <div className="household-title">
            <Trans>My Money</Trans>
          </div>
        </div>
        <div className="household-actions">
          {ENTITIES.map(item => (
            <button
              key={item.id}
              type="button"
              className="household-choice"
              onClick={() => setEntity(item.id)}
              aria-pressed={entity === item.id}
            >
              {item.name}
            </button>
          ))}
          <button
            type="button"
            className="household-choice"
            onClick={() => setDemo(current => !current)}
            aria-pressed={demo}
          >
            {demo ? t('Live books') : t('Demo data')}
          </button>
          {(
            [
              ['light', t('Light')],
              ['dark', t('Dark')],
              ['auto', t('System')],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className="household-choice"
              aria-pressed={themePref === value}
              onClick={() => setThemePref(value)}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            className="household-choice"
            aria-pressed={trayOpen}
            onClick={() => setTrayOpen(open => !open)}
          >
            <Trans>Alerts</Trans>
          </button>
          <button
            type="button"
            className="household-choice"
            onClick={() => {
              setPalette(true);
              setQuery('');
              setPaletteIndex(0);
            }}
          >
            ⌘K
          </button>
        </div>
      </header>

      <div className="household-shell">
        <nav className="household-nav" aria-label={t('My Money')}>
          {PAGES.filter(([id]) => PRIMARY_PAGES.has(id)).map(([id, label]) => (
            <NavLink
              key={id}
              to={`/overview/${id}`}
              className={({ isActive }) =>
                isActive || page === id ? 'is-active' : undefined
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>

        <main>
          {trayOpen && books && (
            <Card title={t('Notifications')}>
              {collectAlerts(books).length === 0 ? (
                <p className="household-muted">
                  <Trans>No quiet alerts right now.</Trans>
                </p>
              ) : (
                collectAlerts(books).map(alert => (
                  <div key={alert.id} className="household-row">
                    <span>
                      {alert.title}. {alert.detail}
                    </span>
                  </div>
                ))
              )}
            </Card>
          )}
          {!demo && loadingBooks && (
            <Card title={t('Opening the budget')}>
              <p className="household-muted">
                <Trans>Reading </Trans>
                {entityById(entity).name} from the open Actual file.
              </p>
            </Card>
          )}
          {!demo && !loadingBooks && liveError && (
            <Card title={t('Budget unavailable')}>
              <p>{liveError}</p>
              <button
                type="button"
                style={{ ...ghostButton, marginTop: 8 }}
                onClick={() => setDemo(true)}
              >
                <Trans>Use demo data</Trans>
              </button>
            </Card>
          )}
          {!demo &&
            books &&
            books.name.toLowerCase() !==
              entityById(entity).name.toLowerCase() && (
              <p className="household-muted" style={{ marginTop: 0 }}>
                <Trans>Showing the open file </Trans>
                {books.name}. A file named {entityById(entity).name} keeps this
                book separate.
              </p>
            )}
          {books && page === 'dashboard' && <HomePage books={books} />}
          {books && page === 'accounts' && (
            <AccountsPage
              books={books}
              initialAccountId={new URLSearchParams(window.location.search).get(
                'account',
              )}
            />
          )}
          {books && page === 'budget' && <BudgetPage books={books} />}
          {books && page === 'reports' && <ReportsPage books={books} />}
          {books && page === 'helpers' && <HelpersPage books={books} />}
          {books && page === 'bills' && (
            <BillsPage books={books} accent={accent} />
          )}
          {books && page === 'calendar' && (
            <CalendarPage books={books} accent={accent} />
          )}
          {books && page === 'subscriptions' && (
            <SubscriptionsPage books={books} />
          )}
          {books && page === 'investments' && (
            <InvestmentsPage books={books} accent={accent} />
          )}
          {books && page === 'debt' && (
            <DebtPage books={books} accent={accent} />
          )}
          {books && page === 'forecast' && (
            <ForecastPage books={books} accent={accent} />
          )}
          {books && page === 'whatif' && (
            <WhatIfPage books={books} accent={accent} />
          )}
          {books && page === 'goals' && (
            <GoalsPage
              goals={books.goals}
              accent={accent}
              onAdd={(goal, amount) =>
                setGoalSaved(current => ({
                  ...current,
                  [goal.id]: contribute(
                    { ...goal, saved: current[goal.id] ?? goal.saved },
                    amount,
                  ).saved,
                }))
              }
            />
          )}
          {books && page === 'search' && (
            <SearchPage
              books={books}
              receipts={receipts}
              onAttach={(transactionId, filename) =>
                setReceipts(current => [
                  ...current,
                  {
                    id: `${transactionId}-${filename}`,
                    transactionId,
                    filename,
                    mime: 'application/octet-stream',
                    bytes: 0,
                  },
                ])
              }
              onRecategorize={(payee, category) =>
                setRules(current => learnFromEdit(current, payee, category))
              }
            />
          )}
          {books && page === 'business' && (
            <BusinessPage entity={entity} books={books} />
          )}
          {books && page === 'combined' && (
            <CombinedPage accent={accent} demo={demo} current={books} />
          )}
          {page === 'connections' && (
            <ConnectionsPage books={books} entity={entity} />
          )}
          {books && page === 'import' && (
            <ImportPage
              key={entity}
              books={books}
              demo={demo}
              entity={entity}
              onHoldings={async holdings => {
                for (const holding of holdings) {
                  assertConnectionEntity(holding.name, entity);
                }
                if (!demo) {
                  for (const holding of holdings) {
                    const exists = books.accounts.some(
                      account =>
                        account.name.toLowerCase() ===
                        holding.name.toLowerCase(),
                    );
                    if (exists) continue;
                    await send('account-create', {
                      name: holding.name,
                      balance: holdingValue(holding) / 100,
                      offBudget: true,
                    });
                  }
                  setBooksEpoch(current => current + 1);
                }
                const next = [...extraHoldings, ...holdings];
                setExtraHoldings(next);
                localStorage.setItem(
                  `overview-holdings-${entity}`,
                  JSON.stringify(next),
                );
              }}
              onImport={rows => {
                const accountId = books.accounts[0]?.id;
                if (!accountId) {
                  return { accepted: [], skipped: [] };
                }
                const result = dedupeImport(
                  books.transactions,
                  rows,
                  accountId,
                );
                const next = [...extraTx, ...result.accepted];
                setExtraTx(next);
                localStorage.setItem(
                  `household-import-${entity}`,
                  JSON.stringify(next),
                );
                return result;
              }}
            />
          )}
          {books && page === 'backups' && <BackupsPage books={books} />}
          {page === 'rules' && <RulesPage rules={rules} setRules={setRules} />}
        </main>
      </div>

      {palette && (
        <div
          role="dialog"
          aria-label={t('Command palette')}
          style={{
            position: 'fixed',
            inset: 0,
            background: theme.overlayBackground,
            display: 'grid',
            placeItems: 'start center',
            paddingTop: '12vh',
            zIndex: 40,
          }}
          onClick={() => setPalette(false)}
        >
          <div
            style={{
              width: 'min(520px, 92vw)',
              background: theme.menuBackground,
              borderRadius: 16,
              padding: 12,
              boxShadow: `0 18px 50px ${theme.cardShadow}`,
            }}
            onClick={event => event.stopPropagation()}
          >
            <input
              autoFocus
              value={query}
              onChange={event => {
                setQuery(event.target.value);
                setPaletteIndex(0);
              }}
              placeholder={t('Jump to a page or switch books')}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: 10,
                border: `1px solid ${theme.tableBorder}`,
                background: theme.cardBackground,
                color: theme.pageText,
              }}
            />
            <div
              style={{ marginTop: 8, display: 'flex', flexDirection: 'column' }}
            >
              {paletteItems.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.run}
                  style={{
                    ...ghostButton,
                    textAlign: 'left',
                    borderRadius: 8,
                    background:
                      index === paletteIndex
                        ? `color-mix(in srgb, ${accent} 18%, ${theme.buttonNormalBackground})`
                        : theme.buttonNormalBackground,
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
