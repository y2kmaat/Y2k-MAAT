import { describe, expect, it } from 'vitest';
import { addDays, addMonths, formatMoney, isISODate, parseAmount, toISODate } from './format';

describe('parseAmount', () => {
  it('reads common inputs into cents', () => {
    expect(parseAmount('24')).toBe(2400);
    expect(parseAmount('$1,250.50')).toBe(125050);
    expect(parseAmount('24.5')).toBe(2450);
    expect(parseAmount('.99')).toBe(99);
    expect(parseAmount('0.1')).toBe(10);
  });
  it('rejects bad amounts', () => {
    for (const bad of ['', 'abc', '-5', '0', '1.234', '12..3', '1e5']) expect(parseAmount(bad)).toBeNull();
  });
});

describe('dates', () => {
  it('validates real calendar dates only', () => {
    expect(isISODate('2026-02-28')).toBe(true);
    expect(isISODate('2026-02-30')).toBe(false);
    expect(isISODate('2026-2-3')).toBe(false);
  });
  it('does month and day arithmetic in local time', () => {
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(addMonths('2026-11', 3)).toBe('2027-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(toISODate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

describe('formatMoney', () => {
  it('formats negatives with a minus sign and optional plus', () => {
    expect(formatMoney(-2400, 'USD')).toMatch(/^−\$24\.00$/);
    expect(formatMoney(2400, 'USD', { sign: true })).toMatch(/^\+\$24\.00$/);
  });
  it('falls back to USD for unknown currency codes', () => {
    expect(formatMoney(100, 'ZZZZ')).toContain('1.00');
  });
});
