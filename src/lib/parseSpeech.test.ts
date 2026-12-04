import { describe, expect, it } from 'vitest';
import { extractAmount, extractDate, parseMeetingText, parseTransactionText, wordsToNumber } from './parseSpeech';
import { DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES } from './categories';

const cats = { expense: DEFAULT_EXPENSE_CATEGORIES, income: DEFAULT_INCOME_CATEGORIES };
const REF = '2026-12-04'; // a Friday

describe('amounts', () => {
  it('handles digits, symbols and words', () => {
    expect(extractAmount('spent 24 dollars')?.cents).toBe(2400);
    expect(extractAmount('paid $65.40 for gas')?.cents).toBe(6540);
    expect(extractAmount('twenty five dollars')?.cents).toBe(2500);
    expect(extractAmount('3 dollars and 50 cents')?.cents).toBe(350);
    expect(extractAmount('got 1.5k from a client')?.cents).toBe(150000);
    expect(extractAmount('got 1,250 paycheck')?.cents).toBe(125000);
  });
  it('converts number words', () => {
    expect(wordsToNumber('one hundred twenty')).toBe(120);
  });
  it('returns null when there is no amount', () => {
    expect(extractAmount('lunch with sam')).toBeNull();
  });
});

describe('dates', () => {
  it('understands relative words', () => {
    expect(extractDate('today', REF)).toBe('2026-12-04');
    expect(extractDate('yesterday', REF)).toBe('2026-12-03');
    expect(extractDate('3 days ago', REF)).toBe('2026-12-01');
    expect(extractDate('on monday', REF)).toBe('2026-11-30');
  });
});

describe('parseTransactionText', () => {
  it('reads the classic example', () => {
    const p = parseTransactionText('Spent 24 dollars on lunch today', REF, cats);
    expect(p.type).toBe('expense');
    expect(p.amount).toBe(2400);
    expect(p.date).toBe(REF);
    expect(p.category).toBe('Food & dining');
  });
  it('detects income, the source, business fund and cash', () => {
    const p = parseTransactionText('Got $20 from Marcus, add it to business cash', REF, cats);
    expect(p.type).toBe('income');
    expect(p.amount).toBe(2000);
    expect(p.merchant).toBe('Marcus');
    expect(p.fund).toBe('business');
    expect(p.method).toBe('Cash');
  });
  it('reports what is missing', () => {
    const p = parseTransactionText('bought some stuff', REF, cats);
    expect(p.amount).toBeNull();
    expect(p.missing).toContain('amount');
  });
});

describe('parseMeetingText', () => {
  it('pulls out attendees, title and action items', () => {
    const m = parseMeetingText('Meeting with Dana and Lee about the spring order. Prices hold until June. Need to send the updated quote.', new Date(2026, 11, 4, 9, 0));
    expect(m.attendees).toEqual(['Dana', 'Lee']);
    expect(m.title.toLowerCase()).toContain('spring order');
    expect(m.actionItems.length).toBeGreaterThan(0);
    expect(m.dateTime).toMatch(/^2026-12-04T\d{2}:\d{2}$/);
  });
});
