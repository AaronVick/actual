import type { Goal } from './types';

export function goalProgress(goal: Goal): {
  ratio: number;
  remaining: number;
  monthsLeft: number | null;
} {
  const remaining = Math.max(0, goal.target - goal.saved);
  return {
    ratio: goal.target === 0 ? 1 : Math.min(1, goal.saved / goal.target),
    remaining,
    monthsLeft: goal.monthly <= 0 ? null : Math.ceil(remaining / goal.monthly),
  };
}

export function contribute(goal: Goal, amount: number): Goal {
  return { ...goal, saved: Math.min(goal.target, goal.saved + amount) };
}
