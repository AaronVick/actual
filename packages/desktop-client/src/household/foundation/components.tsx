import type { ReactNode } from 'react';

import { theme } from '@actual-app/components/theme';
import { formatMoney } from '@actual-app/household';

import { FinancialText } from '#components/FinancialText';

export function Amount({ value }: { value: number }) {
  return (
    <FinancialText className="household-amount">
      {formatMoney(value)}
    </FinancialText>
  );
}

export function Panel({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="household-card">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="household-muted">{children}</p>;
}

export const ghostButton = {
  border: `1px solid ${theme.tableBorder}`,
  background: theme.buttonNormalBackground,
  color: theme.pageText,
  borderRadius: 999,
  padding: '8px 12px',
  cursor: 'pointer',
} as const;

export function Card({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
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

export function Empty({ title, detail }: { title: string; detail: string }) {
  return (
    <div style={{ padding: '28px 8px', textAlign: 'center' }}>
      <div style={{ fontWeight: 650 }}>{title}</div>
      <div className="household-muted" style={{ marginTop: 6 }}>
        {detail}
      </div>
    </div>
  );
}

export function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        background: theme.cardBackground,
        borderRadius: 16,
        padding: 14,
        border: `1px solid ${theme.tableBorder}`,
      }}
    >
      <div className="household-muted" style={{ fontSize: 12 }}>
        {label}
      </div>
      <div style={{ fontSize: 22, fontWeight: 680, marginTop: 4 }}>{value}</div>
    </div>
  );
}
