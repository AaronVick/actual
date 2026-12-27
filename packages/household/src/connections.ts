import type { EntityId } from './types';

export type ConnectionMethod =
  | 'simplefin'
  | 'mercury-api'
  | 'ofx'
  | 'holdings-csv';

export type InstitutionConnection = {
  institution: string;
  entity: EntityId;
  method: ConnectionMethod;
  fallback: ConnectionMethod;
  match: string[];
};

export const INSTITUTION_CONNECTIONS: InstitutionConnection[] = [
  {
    institution: 'NorthWestern Mutual',
    entity: 'personal',
    method: 'simplefin',
    fallback: 'holdings-csv',
    match: ['northwestern mutual', 'northwestern'],
  },
  {
    institution: 'Regions Bank',
    entity: 'personal',
    method: 'simplefin',
    fallback: 'ofx',
    match: ['regions bank', 'regions'],
  },
  {
    institution: 'E*Trade',
    entity: 'personal',
    method: 'simplefin',
    fallback: 'holdings-csv',
    match: ['e*trade', 'etrade', 'e trade'],
  },
  {
    institution: 'Acorns',
    entity: 'personal',
    method: 'simplefin',
    fallback: 'holdings-csv',
    match: ['acorns'],
  },
  {
    institution: 'Robinhood',
    entity: 'personal',
    method: 'simplefin',
    fallback: 'holdings-csv',
    match: ['robinhood'],
  },
  {
    institution: 'Mercury Bank',
    entity: 'aaronvick',
    method: 'simplefin',
    fallback: 'mercury-api',
    match: ['mercury bank', 'mercury'],
  },
  {
    institution: 'Fidelity Investments',
    entity: 'aaronvick',
    method: 'simplefin',
    fallback: 'holdings-csv',
    match: ['fidelity investments'],
  },
];

const EXCLUDED_INSTITUTIONS = [
  'credit union',
  'gold card',
  'robinhood banking',
];

function normalize(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9*]+/g, ' ');
}

export function connectionsFor(entity: EntityId): InstitutionConnection[] {
  return INSTITUTION_CONNECTIONS.filter(item => item.entity === entity);
}

function isExcludedInstitution(name: string): boolean {
  const wanted = normalize(name);
  if (EXCLUDED_INSTITUTIONS.some(token => wanted.includes(token))) {
    return true;
  }
  return (
    wanted.includes('fidelity') && !wanted.includes('fidelity investments')
  );
}

export function connectionForInstitution(
  name: string,
): InstitutionConnection | null {
  const wanted = normalize(name);
  if (!wanted || isExcludedInstitution(wanted)) {
    return null;
  }
  const matches = INSTITUTION_CONNECTIONS.filter(item =>
    item.match.some(token => wanted.includes(normalize(token))),
  );
  matches.sort(
    (left, right) =>
      Math.max(...right.match.map(token => token.length)) -
      Math.max(...left.match.map(token => token.length)),
  );
  return matches[0] ?? null;
}

export function entityForInstitution(name: string): EntityId | null {
  return connectionForInstitution(name)?.entity ?? null;
}

export function accountBelongsToBook(
  entity: EntityId,
  institution: string,
  accountName = '',
): boolean {
  const owner =
    entityForInstitution(institution) ?? entityForInstitution(accountName);
  return owner === entity;
}

export function assertConnectionEntity(
  institution: string,
  entity: EntityId,
): void {
  const owner = entityForInstitution(institution);
  if (owner && owner !== entity) {
    throw new Error(
      `${institution} belongs to ${owner}, not ${entity}. The books stay separate.`,
    );
  }
}

export function mixedAccounts(
  accountNames: string[],
  entity: EntityId,
): string[] {
  return accountNames.filter(name => {
    const owner = entityForInstitution(name);
    return owner != null && owner !== entity;
  });
}
