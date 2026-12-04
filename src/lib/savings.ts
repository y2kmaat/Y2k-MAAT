import type { Cents, ISODate, SavingsGoal } from '../state/types';
import { parseISODate } from './format';

export function goalSaved(g: SavingsGoal): Cents {
  return g.startingBalance + g.contributions.reduce((a, c) => a + c.amount, 0);
}

/** Whole months from `from` to `to`, counting a partly-elapsed month as one. 0 if the date has passed. */
export function monthsBetween(from: ISODate, to: ISODate): number {
  const a = parseISODate(from);
  const b = parseISODate(to);
  if (b <= a) return 0;
  let months = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  if (b.getDate() > a.getDate()) months += 1;
  return Math.max(1, months);
}

export interface GoalEstimate {
  saved: Cents;
  remaining: Cents;
  progress: number; // 0..1
  monthsLeft: number;
  /** Estimated monthly contribution needed. null when the date has passed or the goal is met. */
  monthly: Cents | null;
  status: 'met' | 'past-due' | 'on-track-needed';
}

/**
 * Estimates the monthly contribution needed to reach the target by the target date.
 * With an assumed yearly growth rate r, it solves the future value of an annuity:
 *   target = saved·(1+i)^n + P·((1+i)^n − 1)/i,  i = r/12
 * With r = 0 it is simply remaining / months. This is an estimate, not advice.
 */
export function estimateGoal(g: SavingsGoal, ref: ISODate): GoalEstimate {
  const saved = goalSaved(g);
  const remaining = Math.max(0, g.targetAmount - saved);
  const progress = g.targetAmount > 0 ? Math.min(1, saved / g.targetAmount) : 0;
  const monthsLeft = monthsBetween(ref, g.targetDate);
  if (remaining === 0) return { saved, remaining, progress, monthsLeft, monthly: 0, status: 'met' };
  if (monthsLeft === 0) return { saved, remaining, progress, monthsLeft, monthly: null, status: 'past-due' };
  const i = Math.max(0, g.assumedAnnualReturn) / 100 / 12;
  let monthly: number;
  if (i === 0) monthly = remaining / monthsLeft;
  else {
    const growth = Math.pow(1 + i, monthsLeft);
    monthly = (g.targetAmount - saved * growth) / ((growth - 1) / i);
  }
  return { saved, remaining, progress, monthsLeft, monthly: Math.max(0, Math.ceil(monthly)), status: 'on-track-needed' };
}
