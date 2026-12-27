import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { NavLink, useParams } from 'react-router';

import { theme } from '@actual-app/components/theme';
import { send } from '@actual-app/core/platform/client/connection';
import {
  accountantCsv,
  allocation,
  applyHoldings,
  assertConnectionEntity,
  budgetProgress,
  cashFlow,
  collectAlerts,
  combinedNetWorth,
  connectionsFor,
  contribute,
  dedupeImport,
  detectSubscriptions,
  ENTITIES,
  entityById,
  expandSchedules,
  forecastCash,
  formatMoney,
  goalProgress,
  holdingValue,
  learnFromEdit,
  lowestPoint,
  mixedAccounts,
  monthGrid,
  monthlySpend,
  netWorth,
  ownerTransfers,
  parseCsv,
  parseHoldingsCsv,
  payoffPlan,
  performance,
  profitAndLoss,
  runWhatIf,
  sampleBooks,
  savingsRate,
  searchTransactions,
  spendByCategory,
  taxReport,
  upcoming,
} from '@actual-app/household';
import type {
  Books,
  CategoryRule,
  EntityId,
  Goal,
  Holding,
  Receipt,
} from '@actual-app/household';

import { loadBudget } from '#budgetfiles/budgetfilesSlice';
import { useFeatureFlag } from '#hooks/useFeatureFlag';
import { useMetadataPref } from '#hooks/useMetadataPref';
import { useNavigate } from '#hooks/useNavigate';
import { useDispatch } from '#redux';
import { useTheme } from '#style/theme';

import { BarChart, LineChart } from './charts';
import { findEntityBudget, loadOpenBooks } from './loadLiveBooks';

const PAGES = [
  ['dashboard', 'Dashboard'],
  ['calendar', 'Calendar'],
  ['subscriptions', 'Subscriptions'],
  ['investments', 'Investments'],
  ['debt', 'Debt'],
  ['forecast', 'Forecast'],
  ['whatif', 'What-if'],
  ['goals', 'Goals'],
  ['search', 'Search'],
  ['business', 'AaronVick'],
  ['combined', 'Combined'],
  ['import', 'Import'],
  ['connections', 'Connections'],
  ['backups', 'Backups'],
  ['rules', 'Rules'],
] as const;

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
  const page = (
    PAGES.some(([id]) => id === params.page) ? params.page : 'dashboard'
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
  const [drill, setDrill] = useState<string | null>(null);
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
  const [widgets, setWidgets] = useState<Record<string, boolean>>(() =>
    readJson('household-widgets', {
      netWorth: true,
      spend: true,
      savings: true,
      bills: true,
      budget: true,
      alerts: true,
    }),
  );
  const [demo, setDemo] = useState(
    () => localStorage.getItem('overview-demo') === '1',
  );
  const [liveBooks, setLiveBooks] = useState<Books | null>(null);
  const [liveError, setLiveError] = useState('');
  const [loadingBooks, setLoadingBooks] = useState(true);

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

  useEffect(() => {
    localStorage.setItem('household-widgets', JSON.stringify(widgets));
  }, [widgets]);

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
        minHeight: '100%',
        background: theme.pageBackground,
        color: theme.pageText,
        ['--entity-accent' as string]: accent,
      }}
    >
      <style>{`
        .household-root { font-family: "Segoe UI", "Helvetica Neue", sans-serif; max-width: 100%; overflow-x: hidden; }
        .household-shell, .household-shell > * { min-width: 0; }
        .household-nav { max-width: 100%; }
        .household-root a { color: inherit; text-decoration: none; }
        .household-card { transition: transform 160ms ease, box-shadow 160ms ease; }
        .household-root button, .household-root input, .household-root select { font: inherit; }
        .household-form label { display: flex; flex-direction: column; gap: 4px; }
        .household-root input, .household-root select, .household-root textarea { max-width: 100%; box-sizing: border-box; }
        @media (prefers-reduced-motion: reduce) {
          .household-root *, .household-card { transition: none !important; animation: none !important; }
        }
        @media (max-width: 800px) {
          .household-shell { grid-template-columns: 1fr !important; padding: 12px !important; }
          .household-nav { flex-direction: row !important; overflow-x: auto; }
          .household-metrics { grid-template-columns: 1fr 1fr !important; }
          .household-split { grid-template-columns: 1fr !important; }
          .household-actions { flex-wrap: wrap; }
        }
      `}</style>

      <header
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 12,
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '18px 22px',
          borderBottom: `1px solid ${theme.tableBorder}`,
          background: `linear-gradient(180deg, color-mix(in srgb, ${accent} 16%, ${theme.cardBackground}), ${theme.cardBackground})`,
        }}
      >
        <div>
          <div
            style={{
              fontSize: 12,
              letterSpacing: '0.08em',
              color: theme.pageTextLight,
            }}
          >
            OVERVIEW
          </div>
          <div style={{ fontSize: 22, fontWeight: 650 }}>
            <Trans>Money, clearly</Trans>
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            gap: 8,
            alignItems: 'center',
            flexWrap: 'wrap',
          }}
        >
          {ENTITIES.map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => setEntity(item.id)}
              aria-pressed={entity === item.id}
              style={{
                border: `1px solid ${entity === item.id ? item.accent : theme.tableBorder}`,
                background:
                  entity === item.id
                    ? item.accent
                    : theme.buttonNormalBackground,
                color:
                  entity === item.id ? theme.buttonPrimaryText : theme.pageText,
                borderRadius: 999,
                padding: '8px 14px',
                cursor: 'pointer',
                fontWeight: 650,
              }}
            >
              {item.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setDemo(current => !current)}
            aria-pressed={demo}
            style={ghostButton}
          >
            {demo ? t('Live books') : t('Demo data')}
          </button>
          <button
            type="button"
            onClick={() =>
              setThemePref(themePref === 'dark' ? 'light' : 'dark')
            }
            style={ghostButton}
          >
            {themePref === 'dark' ? t('Light') : t('Dark')}
          </button>
          <button
            type="button"
            onClick={() => {
              setPalette(true);
              setQuery('');
              setPaletteIndex(0);
            }}
            style={ghostButton}
          >
            ⌘K
          </button>
        </div>
      </header>

      <div
        className="household-shell"
        style={{
          display: 'grid',
          gridTemplateColumns: '200px 1fr',
          gap: 18,
          padding: 18,
          paddingBottom: 96,
        }}
      >
        <nav
          className="household-nav"
          style={{ display: 'flex', flexDirection: 'column', gap: 4 }}
        >
          {PAGES.map(([id, label]) => (
            <NavLink
              key={id}
              to={`/overview/${id}`}
              style={({ isActive }) => ({
                padding: '8px 10px',
                borderRadius: 10,
                background:
                  isActive || page === id
                    ? `color-mix(in srgb, ${accent} 18%, transparent)`
                    : 'transparent',
                color: theme.pageText,
                whiteSpace: 'nowrap',
                borderLeft:
                  isActive || page === id
                    ? `3px solid ${accent}`
                    : '3px solid transparent',
              })}
            >
              {label}
            </NavLink>
          ))}
        </nav>

        <main>
          {!demo && loadingBooks && (
            <Card title={t('Opening the budget')}>
              <p style={{ color: theme.pageTextLight }}>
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
              <p style={{ color: theme.pageTextLight, marginTop: 0 }}>
                <Trans>Showing the open file </Trans>
                {books.name}. A file named {entityById(entity).name} keeps this
                book separate.
              </p>
            )}
          {books && page === 'dashboard' && (
            <Dashboard
              books={books}
              accent={accent}
              widgets={widgets}
              setWidgets={setWidgets}
              drill={drill}
              setDrill={setDrill}
            />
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

const ghostButton = {
  border: `1px solid ${theme.tableBorder}`,
  background: theme.buttonNormalBackground,
  color: theme.pageText,
  borderRadius: 999,
  padding: '8px 12px',
  cursor: 'pointer',
} as const;

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section
      className="household-card"
      style={{
        background: theme.cardBackground,
        border: `1px solid ${theme.tableBorder}`,
        borderRadius: 16,
        padding: 16,
        boxShadow: `0 8px 24px ${theme.cardShadow}`,
      }}
    >
      <h2 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 650 }}>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Empty({ title, detail }: { title: string; detail: string }) {
  return (
    <div style={{ padding: '28px 8px', textAlign: 'center' }}>
      <div style={{ fontWeight: 650 }}>{title}</div>
      <div style={{ color: theme.pageTextLight, marginTop: 6 }}>{detail}</div>
    </div>
  );
}

function Onboarding({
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

function Dashboard({
  books,
  accent,
  widgets,
  setWidgets,
  drill,
  setDrill,
}: {
  books: ReturnType<typeof sampleBooks>;
  accent: string;
  widgets: Record<string, boolean>;
  setWidgets: (next: Record<string, boolean>) => void;
  drill: string | null;
  setDrill: (value: string | null) => void;
}) {
  const { t } = useTranslation();
  const spend = spendByCategory(books);
  const bills = upcoming(
    expandSchedules(books.schedules, books.asOf, '2027-01-31'),
    books.asOf,
    21,
  );
  const progress = budgetProgress(books);
  const alerts = collectAlerts(books);
  const drilled = drill
    ? books.transactions.filter(transaction =>
        /^\d{4}-\d{2}/.test(drill)
          ? transaction.date.startsWith(drill.slice(0, 7))
          : transaction.category === drill &&
            transaction.date.startsWith(books.asOf.slice(0, 7)),
      )
    : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {Object.keys(widgets).map(key => (
          <label
            key={key}
            style={{
              fontSize: 13,
              color: theme.pageTextLight,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              whiteSpace: 'nowrap',
            }}
          >
            <input
              type="checkbox"
              checked={widgets[key]}
              onChange={() => setWidgets({ ...widgets, [key]: !widgets[key] })}
            />{' '}
            {{
              netWorth: t('Net worth'),
              spend: t('Spend'),
              savings: t('Savings'),
              bills: t('Bills'),
              budget: t('Budget'),
              alerts: t('Alerts'),
            }[key] ?? key}
          </label>
        ))}
      </div>
      <div
        className="household-metrics"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 12,
        }}
      >
        {widgets.netWorth && (
          <Metric label={t('Net worth')} value={formatMoney(netWorth(books))} />
        )}
        {widgets.spend && (
          <Metric
            label={t('Spent this month')}
            value={formatMoney(monthlySpend(books))}
          />
        )}
        {widgets.savings && (
          <Metric
            label={t('Savings rate')}
            value={`${Math.round(savingsRate(books) * 100)}%`}
          />
        )}
        {widgets.budget && (
          <Metric
            label={t('Budget used')}
            value={`${Math.round(progress.ratio * 100)}%`}
          />
        )}
      </div>
      <Card title={t('Net worth history')}>
        <LineChart
          accent={accent}
          series={books.netWorthHistory.map(point => ({
            label: point.date,
            value: point.value,
          }))}
          onSelect={label => setDrill(label)}
        />
      </Card>
      <div
        className="household-split"
        style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: 12 }}
      >
        <Card title={t('Spending by category')}>
          {spend.length === 0 ? (
            <Empty
              title={t('No spending yet')}
              detail="Imported charges will show up here."
            />
          ) : (
            <BarChart
              accent={accent}
              bars={spend.map(row => ({
                label: row.category,
                value: row.amount,
                display: formatMoney(row.amount),
              }))}
              onSelect={setDrill}
            />
          )}
        </Card>
        <Card title={t('Coming up')}>
          {widgets.bills && bills.length === 0 ? (
            <Empty
              title={t('Nothing scheduled')}
              detail="Bills and paydays land on the calendar."
            />
          ) : (
            <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
              {bills.slice(0, 6).map(bill => (
                <li
                  key={bill.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '6px 0',
                    borderBottom: `1px solid ${theme.tableBorder}`,
                  }}
                >
                  <span>
                    {bill.date} · {bill.name}
                  </span>
                  <span>{formatMoney(bill.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      {widgets.alerts && (
        <Card title={t('Alerts')}>
          {alerts.length === 0 ? (
            <Empty
              title={t('All quiet')}
              detail="Price changes and unusual spending will appear here."
            />
          ) : (
            alerts.map(alert => (
              <div
                key={alert.id}
                style={{ padding: '6px 0', color: theme.warningText }}
              >
                {alert.title}. {alert.detail}
              </div>
            ))
          )}
        </Card>
      )}
      {drill && (
        <Card title={`Transactions · ${drill}`}>
          {drilled.length === 0 ? (
            <Empty
              title={t('No matching charges')}
              detail="Pick a category bar to see the charges behind it."
            />
          ) : (
            drilled.map(transaction => (
              <div
                key={transaction.id}
                style={{ display: 'flex', justifyContent: 'space-between' }}
              >
                <span>
                  {transaction.date} · {transaction.payee}
                </span>
                <span>{formatMoney(transaction.amount)}</span>
              </div>
            ))
          )}
        </Card>
      )}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        background: theme.cardBackground,
        borderRadius: 16,
        padding: 14,
        border: `1px solid ${theme.tableBorder}`,
      }}
    >
      <div style={{ color: theme.pageTextLight, fontSize: 12 }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 680, marginTop: 4 }}>{value}</div>
    </div>
  );
}

function CalendarPage({
  books,
  accent,
}: {
  books: ReturnType<typeof sampleBooks>;
  accent: string;
}) {
  const [selected, setSelected] = useState(books.asOf);
  const events = expandSchedules(books.schedules, '2026-12-01', '2027-01-31');
  const grid = monthGrid(2026, 12);
  const dayEvents = events.filter(event => event.date === selected);
  return (
    <div
      className="household-split"
      style={{ display: 'grid', gridTemplateColumns: '1.4fr 0.8fr', gap: 12 }}
    >
      <Card title="December 2026">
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
                  <div key={mark.id} style={{ fontSize: 10, color: accent }}>
                    {mark.name}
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

function SubscriptionsPage({
  books,
}: {
  books: ReturnType<typeof sampleBooks>;
}) {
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

function InvestmentsPage({
  books,
  accent,
}: {
  books: ReturnType<typeof sampleBooks>;
  accent: string;
}) {
  const { t } = useTranslation();
  if (books.holdings.length === 0) {
    return (
      <Card title={t('Investments')}>
        <Empty
          title={t('No holdings on this book')}
          detail="Personal brokerage holdings live on the Personal book."
        />
      </Card>
    );
  }
  const perf = performance(books.holdings);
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
        <Metric label={t('Value')} value={formatMoney(perf.value)} />
        <Metric label={t('Gain')} value={formatMoney(perf.gain)} />
        <Metric
          label={t('Return')}
          value={`${(perf.returnRate * 100).toFixed(1)}%`}
        />
      </div>
      <Card title={t('Allocation')}>
        <BarChart
          accent={accent}
          bars={allocation(books.holdings).map(slice => ({
            label: slice.assetClass,
            value: slice.value,
            display: formatMoney(slice.value),
          }))}
        />
      </Card>
      <Card title={t('Holdings')}>
        {books.holdings.map(holding => (
          <div
            key={holding.symbol}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              padding: '6px 0',
            }}
          >
            <span>
              {holding.symbol === holding.name
                ? holding.name
                : `${holding.symbol} · ${holding.name}`}
            </span>
            <span>
              {formatMoney(Math.round(holding.shares * holding.price))}
            </span>
          </div>
        ))}
      </Card>
    </div>
  );
}

function DebtPage({
  books,
  accent,
}: {
  books: ReturnType<typeof sampleBooks>;
  accent: string;
}) {
  const { t } = useTranslation();
  const [strategy, setStrategy] = useState<'avalanche' | 'snowball'>(
    'avalanche',
  );
  const [extra, setExtra] = useState(10000);
  if (books.debts.length === 0) {
    return (
      <Card title={t('Debt')}>
        <Empty
          title={t('No debts on this book')}
          detail="Loans and cards on Personal show a payoff timeline here."
        />
      </Card>
    );
  }
  const plan = payoffPlan(books.debts, extra, strategy);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Card title={t('Payoff plan')}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <button
            type="button"
            style={ghostButton}
            onClick={() => setStrategy('avalanche')}
          >
            <Trans>Avalanche</Trans>
          </button>
          <button
            type="button"
            style={ghostButton}
            onClick={() => setStrategy('snowball')}
          >
            <Trans>Snowball</Trans>
          </button>
          <label>
            <Trans>Extra</Trans>{' '}
            <input
              type="number"
              value={extra / 100}
              onChange={event =>
                setExtra(Math.round(Number(event.target.value) * 100))
              }
            />
          </label>
        </div>
        <div>
          {plan.months} months · interest {formatMoney(plan.totalInterest)} ·
          order {plan.order.join(', ')}
        </div>
        <LineChart
          accent={accent}
          series={plan.schedule
            .filter((_, index) => index % 3 === 0)
            .map(point => ({
              label: String(point.month),
              value: point.remaining,
            }))}
        />
      </Card>
    </div>
  );
}

function ForecastPage({
  books,
  accent,
}: {
  books: ReturnType<typeof sampleBooks>;
  accent: string;
}) {
  const points = forecastCash(books, 90);
  const low = lowestPoint(points);
  return (
    <Card title="90-day cash forecast">
      <div style={{ marginBottom: 8, color: theme.pageTextLight }}>
        <Trans>Lowest point </Trans>
        {low ? `${low.date} · ${formatMoney(low.balance)}` : '—'}
      </div>
      <LineChart
        accent={accent}
        series={points
          .filter((_, index) => index % 3 === 0)
          .map(point => ({ label: point.date, value: point.balance }))}
      />
    </Card>
  );
}

function WhatIfPage({
  books,
  accent,
}: {
  books: ReturnType<typeof sampleBooks>;
  accent: string;
}) {
  const { t } = useTranslation();
  const [purchase, setPurchase] = useState(0);
  const [cancel, setCancel] = useState('');
  const [extraSavings, setExtraSavings] = useState(0);
  const [extraDebt, setExtraDebt] = useState(0);
  const result = runWhatIf(books, {
    purchase: purchase || undefined,
    cancelPayee: cancel || undefined,
    extraSavings: extraSavings || undefined,
    extraDebtPayment: extraDebt || undefined,
  });
  const sample = (points: typeof result.baseline) =>
    points
      .filter((_, index) => index % 5 === 0)
      .map(point => ({
        label: point.date,
        value: point.balance,
      }));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Card title={t('Scenario')}>
        <div
          className="household-form"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
            gap: 10,
          }}
        >
          <label>
            <Trans>Purchase</Trans>
            <input
              type="number"
              value={purchase / 100}
              onChange={event =>
                setPurchase(Math.round(Number(event.target.value) * 100))
              }
            />
          </label>
          <label>
            <Trans>Cancel</Trans>
            <select
              value={cancel}
              onChange={event => setCancel(event.target.value)}
            >
              <option value="">
                <Trans>None</Trans>
              </option>
              <option value={t('Netflix')}>
                <Trans>Netflix</Trans>
              </option>
              <option value={t('Spotify')}>
                <Trans>Spotify</Trans>
              </option>
              <option value={t('Cloud Host')}>
                <Trans>Cloud Host</Trans>
              </option>
            </select>
          </label>
          <label>
            <Trans>Extra savings</Trans>
            <input
              type="number"
              value={extraSavings / 100}
              onChange={event =>
                setExtraSavings(Math.round(Number(event.target.value) * 100))
              }
            />
          </label>
          <label>
            <Trans>Extra debt payment / mo</Trans>
            <input
              type="number"
              value={extraDebt / 100}
              onChange={event =>
                setExtraDebt(Math.round(Number(event.target.value) * 100))
              }
            />
          </label>
        </div>
      </Card>
      <div
        className="household-metrics"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 12,
        }}
      >
        <Metric
          label={t('Scenario vs baseline')}
          value={formatMoney(result.delta)}
        />
        <Metric
          label={t('Savings rate')}
          value={`${Math.round(result.savingsRate * 100)}%`}
        />
        <Metric
          label={t('Emergency fund')}
          value={`${result.emergencyMonths.toFixed(1)} mo`}
        />
      </div>
      <Card title={t('Baseline and scenario')}>
        <LineChart
          accent={accent}
          series={sample(result.scenario)}
          secondary={sample(result.baseline)}
        />
        <div style={{ color: theme.pageTextLight, fontSize: 13 }}>
          Solid line is the scenario. Dashed line is the baseline.
        </div>
      </Card>
    </div>
  );
}

function GoalsPage({
  goals,
  accent,
  onAdd,
}: {
  goals: Goal[];
  accent: string;
  onAdd: (goal: Goal, amount: number) => void;
}) {
  const { t } = useTranslation();
  if (goals.length === 0) {
    return (
      <Card title={t('Goals')}>
        <Empty
          title={t('No goals yet')}
          detail="Sinking funds keep a target and a monthly set-aside."
        />
      </Card>
    );
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {goals.map(goal => {
        const progress = goalProgress(goal);
        return (
          <Card key={goal.id} title={goal.name}>
            <div
              style={{
                height: 10,
                borderRadius: 99,
                background: theme.pillBackground,
              }}
            >
              <div
                style={{
                  width: `${progress.ratio * 100}%`,
                  height: '100%',
                  background: accent,
                  borderRadius: 99,
                }}
              />
            </div>
            <div style={{ marginTop: 8 }}>
              {formatMoney(goal.saved)} of {formatMoney(goal.target)}
              {progress.monthsLeft !== null
                ? ` · ${progress.monthsLeft} months left`
                : ''}
            </div>
            <button
              type="button"
              style={{ ...ghostButton, marginTop: 8 }}
              onClick={() => onAdd(goal, goal.monthly)}
            >
              <Trans>Add this month's set-aside</Trans>
            </button>
          </Card>
        );
      })}
    </div>
  );
}

function SearchPage({
  books,
  receipts,
  onAttach,
  onRecategorize,
}: {
  books: ReturnType<typeof sampleBooks>;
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

function BusinessPage({ entity, books }: { entity: EntityId; books: Books }) {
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

function CombinedPage({
  accent,
  demo,
  current,
}: {
  accent: string;
  demo: boolean;
  current: Books;
}) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [personal, setPersonal] = useState<Books | null>(
    demo ? sampleBooks('personal') : null,
  );
  const [business, setBusiness] = useState<Books | null>(
    demo ? sampleBooks('aaronvick') : null,
  );
  const [error, setError] = useState('');

  useEffect(() => {
    if (demo) {
      setPersonal(sampleBooks('personal'));
      setBusiness(sampleBooks('aaronvick'));
      setError('');
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const personalFile = await findEntityBudget('personal');
        const businessFile = await findEntityBudget('aaronvick');
        if (!personalFile || !businessFile) {
          if (!cancelled) {
            setError(
              'Create Actual files named Personal and AaronVick to see the combined total.',
            );
          }
          return;
        }
        await dispatch(loadBudget({ id: personalFile.id }));
        const personalBooks = await loadOpenBooks(
          'personal',
          personalFile.name,
        );
        await dispatch(loadBudget({ id: businessFile.id }));
        const businessBooks = await loadOpenBooks(
          'aaronvick',
          businessFile.name,
        );
        const restore = await findEntityBudget(current.entity);
        if (restore) {
          await dispatch(loadBudget({ id: restore.id }));
        }
        if (!cancelled) {
          setPersonal(personalBooks);
          setBusiness(businessBooks);
          setError('');
        }
      } catch (caught) {
        if (!cancelled) {
          setError(
            caught instanceof Error
              ? caught.message
              : 'Could not read both books',
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [demo, current.entity, dispatch]);

  if (error) {
    return (
      <Card title={t('Combined net worth')}>
        <p>{error}</p>
      </Card>
    );
  }
  if (!personal || !business) {
    return (
      <Card title={t('Combined net worth')}>
        <p style={{ color: theme.pageTextLight }}>
          Reading Personal and AaronVick without mixing the books.
        </p>
      </Card>
    );
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Metric
        label={t('Combined net worth')}
        value={formatMoney(combinedNetWorth(personal, business))}
      />
      <Card title={t('Read-only split')}>
        <div>
          <Trans>Personal </Trans>
          {formatMoney(netWorth(personal))}
        </div>
        <div>
          <Trans>AaronVick </Trans>
          {formatMoney(netWorth(business))}
        </div>
        <p style={{ color: theme.pageTextLight }}>
          The books stay separate. This view only adds the two net-worth totals.
        </p>
        <LineChart
          accent={accent}
          series={personal.netWorthHistory.map((point, index) => ({
            label: point.date,
            value: point.value + (business.netWorthHistory[index]?.value ?? 0),
          }))}
        />
      </Card>
    </div>
  );
}

function ImportPage({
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

function ConnectionsPage({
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
          this budget.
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

function BackupsPage({ books }: { books: Books }) {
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

function RulesPage({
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
