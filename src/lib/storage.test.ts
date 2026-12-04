import { describe, expect, it } from 'vitest';
import { STORAGE_KEY, emptyData, loadData, sanitize, saveData } from './storage';
import { reducer } from '../state/reducer';
import { balanceAt, categoryBreakdown, hasSample, totalsFor } from './stats';

function memory() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
}

describe('storage', () => {
  it('round-trips data', () => {
    const s = memory();
    const d = reducer(emptyData(), { type: 'tx/upsert', tx: { id: 'a', type: 'expense', amount: 500, date: '2026-12-01', category: 'Groceries', merchant: 'Shop', notes: '', fund: 'personal', method: 'Cash', createdAt: 'x' } });
    expect(saveData(d, s)).toBeNull();
    const back = loadData(s);
    expect(back.firstRun).toBe(false);
    expect(back.data.transactions).toHaveLength(1);
  });
  it('reports first run and corrupt data without crashing', () => {
    const s = memory();
    expect(loadData(s).firstRun).toBe(true);
    s.setItem(STORAGE_KEY, '{not json');
    const r = loadData(s);
    expect(r.error).toBeTruthy();
    expect(r.data.transactions).toEqual([]);
  });
  it('reports a save failure', () => {
    expect(saveData(emptyData(), { setItem: () => { throw new Error('quota'); } })).toMatch(/Saving failed/);
  });
  it('drops invalid records and never imports a full card number', () => {
    const d = sanitize({
      transactions: [{ type: 'expense', amount: -5, date: '2026-12-01' }, { type: 'income', amount: 100, date: 'bad' }],
      cards: [
        { nickname: 'Ok', last4: '1234', network: 'Visa' },
        { nickname: 'Bad', last4: '1234', notes: '4111 1111 1111 1111' },
        { nickname: 'Long', last4: '12345' },
      ],
    });
    expect(d.transactions).toHaveLength(0);
    expect(d.cards.map((c) => c.nickname)).toEqual(['Ok']);
  });
});

describe('reducer and stats', () => {
  it('loads and removes sample data without touching real records', () => {
    let d = reducer(emptyData(), { type: 'tx/upsert', tx: { id: 'mine', type: 'income', amount: 2000, date: '2026-12-02', category: 'Gift', merchant: 'Gran', notes: '', fund: 'personal', method: 'Cash', createdAt: 'x' } });
    d = reducer(d, { type: 'sample/load', ref: '2026-12-04' });
    expect(hasSample(d)).toBe(true);
    d = reducer(d, { type: 'sample/remove' });
    expect(hasSample(d)).toBe(false);
    expect(d.transactions.map((t) => t.id)).toEqual(['mine']);
  });
  it('computes totals, balance and categories consistently', () => {
    let d = emptyData();
    d = reducer(d, { type: 'settings/update', settings: { openingBalance: 10000 } });
    const base = { notes: '', fund: 'personal' as const, method: '' as const, createdAt: 'x' };
    d = reducer(d, { type: 'tx/upsert', tx: { ...base, id: '1', type: 'income', amount: 5000, date: '2026-12-01', category: 'Salary', merchant: 'Job' } });
    d = reducer(d, { type: 'tx/upsert', tx: { ...base, id: '2', type: 'expense', amount: 1500, date: '2026-12-02', category: 'Groceries', merchant: 'Shop' } });
    d = reducer(d, { type: 'tx/upsert', tx: { ...base, id: '3', type: 'expense', amount: 500, date: '2026-11-30', category: 'Transport', merchant: 'Bus' } });
    expect(totalsFor(d.transactions, '2026-12')).toEqual({ income: 5000, expenses: 1500, net: 3500, count: 2 });
    expect(balanceAt(d, '2026-12-31')).toBe(10000 + 5000 - 1500 - 500);
    expect(balanceAt(d, '2026-11-30')).toBe(9500);
    expect(categoryBreakdown(d.transactions, '2026-12').rows).toEqual([{ category: 'Groceries', amount: 1500, share: 1 }]);
    d = reducer(d, { type: 'tx/delete', id: '2' });
    expect(totalsFor(d.transactions, '2026-12').expenses).toBe(0);
  });
});
