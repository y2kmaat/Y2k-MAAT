import { describe, expect, it } from 'vitest';
import type { SavingsGoal } from '../state/types';
import { estimateGoal, monthsBetween } from './savings';

const goal = (p: Partial<SavingsGoal>): SavingsGoal => ({
  id: 'g', childName: '', goalName: 'Fund', targetAmount: 1200000, targetDate: '2027-12-04', startingBalance: 0,
  assumedAnnualReturn: 0, contributions: [], createdAt: '', ...p,
});

describe('savings estimate', () => {
  it('counts months', () => {
    expect(monthsBetween('2026-12-04', '2027-12-04')).toBe(12);
    expect(monthsBetween('2026-12-04', '2026-12-20')).toBe(1);
    expect(monthsBetween('2026-12-04', '2026-12-01')).toBe(0);
  });
  it('splits the remainder evenly with no growth', () => {
    const e = estimateGoal(goal({ startingBalance: 200000 }), '2026-12-04');
    expect(e.remaining).toBe(1000000);
    expect(e.monthsLeft).toBe(12);
    expect(e.monthly).toBe(83334);
  });
  it('needs less each month when growth is assumed', () => {
    const flat = estimateGoal(goal({}), '2026-12-04').monthly!;
    const grow = estimateGoal(goal({ assumedAnnualReturn: 5 }), '2026-12-04').monthly!;
    expect(grow).toBeLessThan(flat);
  });
  it('reports met and past-due goals', () => {
    expect(estimateGoal(goal({ startingBalance: 1200000 }), '2026-12-04').status).toBe('met');
    const late = estimateGoal(goal({ targetDate: '2026-01-01' }), '2026-12-04');
    expect(late.status).toBe('past-due');
    expect(late.monthly).toBeNull();
  });
});
