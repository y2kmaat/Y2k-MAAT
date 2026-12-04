import type { AppData, Cents, Fund, Transaction } from '../state/types';
import { addMonths, monthKey } from './format';
import { goalSaved } from './savings';

export interface MonthTotals {
  income: Cents;
  expenses: Cents;
  net: Cents;
  count: number;
}

export function totalsFor(txs: Transaction[], month: string, fund?: Fund): MonthTotals {
  let income = 0;
  let expenses = 0;
  let count = 0;
  for (const t of txs) {
    if (monthKey(t.date) !== month || (fund && t.fund !== fund)) continue;
    count++;
    if (t.type === 'income') income += t.amount;
    else expenses += t.amount;
  }
  return { income, expenses, net: income - expenses, count };
}

/** Balance = opening balance + all income − all expenses, up to and including `upTo` (a date). */
export function balanceAt(data: AppData, upTo: string, fund?: Fund): Cents {
  let b = fund ? 0 : data.settings.openingBalance;
  for (const t of data.transactions) {
    if (t.date > upTo || (fund && t.fund !== fund)) continue;
    b += t.type === 'income' ? t.amount : -t.amount;
  }
  return b;
}

/** Cash on hand: cash income minus cash spending, all time. */
export function cashOnHand(txs: Transaction[], fund?: Fund): Cents {
  let c = 0;
  for (const t of txs) {
    if (t.method !== 'Cash' || (fund && t.fund !== fund)) continue;
    c += t.type === 'income' ? t.amount : -t.amount;
  }
  return c;
}

export function categoryBreakdown(txs: Transaction[], month: string, type: 'income' | 'expense' = 'expense') {
  const map = new Map<string, Cents>();
  let total = 0;
  for (const t of txs) {
    if (t.type !== type || monthKey(t.date) !== month) continue;
    map.set(t.category, (map.get(t.category) ?? 0) + t.amount);
    total += t.amount;
  }
  return {
    total,
    rows: [...map.entries()].map(([category, amount]) => ({ category, amount, share: total ? amount / total : 0 })).sort((a, b) => b.amount - a.amount),
  };
}

export function monthlySeries(txs: Transaction[], endMonth: string, months = 6) {
  return Array.from({ length: months }, (_, i) => {
    const m = addMonths(endMonth, i - (months - 1));
    return { month: m, ...totalsFor(txs, m) };
  });
}

export function savingsSummary(data: AppData) {
  let saved = 0;
  let target = 0;
  for (const g of data.goals) {
    saved += goalSaved(g);
    target += g.targetAmount;
  }
  return { saved, target, progress: target ? Math.min(1, saved / target) : 0 };
}

export function contributionsInMonth(data: AppData, month: string): Cents {
  let c = 0;
  for (const g of data.goals) for (const x of g.contributions) if (monthKey(x.date) === month) c += x.amount;
  return c;
}

export function hasSample(data: AppData): boolean {
  return [data.transactions, data.goals, data.cards, data.meetings].some((list) => list.some((r) => r.sample));
}
