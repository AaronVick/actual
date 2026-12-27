import type { Holding } from './types';

export type AllocationSlice = {
  assetClass: string;
  value: number;
  weight: number;
};

export function holdingValue(holding: Holding): number {
  return Math.round(holding.shares * holding.price);
}

export function portfolioValue(holdings: Holding[]): number {
  return holdings.reduce((total, holding) => total + holdingValue(holding), 0);
}

export function portfolioCost(holdings: Holding[]): number {
  return holdings.reduce((total, holding) => total + holding.costBasis, 0);
}

export function portfolioGain(holdings: Holding[]): number {
  return portfolioValue(holdings) - portfolioCost(holdings);
}

export function allocation(holdings: Holding[]): AllocationSlice[] {
  const total = portfolioValue(holdings);
  const buckets = new Map<string, number>();
  for (const holding of holdings) {
    buckets.set(
      holding.assetClass,
      (buckets.get(holding.assetClass) ?? 0) + holdingValue(holding),
    );
  }
  return [...buckets.entries()]
    .map(([assetClass, value]) => ({
      assetClass,
      value,
      weight: total === 0 ? 0 : value / total,
    }))
    .sort((a, b) => b.value - a.value);
}

export function performance(holdings: Holding[]): {
  value: number;
  cost: number;
  gain: number;
  returnRate: number;
} {
  const value = portfolioValue(holdings);
  const cost = portfolioCost(holdings);
  const gain = value - cost;
  return {
    value,
    cost,
    gain,
    returnRate: cost === 0 ? 0 : gain / cost,
  };
}
