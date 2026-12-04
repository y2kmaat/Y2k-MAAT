import { describe, expect, it } from 'vitest';
import { parseReceiptText } from './parseReceipt';

const RECEIPT = `CORNER MARKET
123 Main St
Tel 555-0100
12/02/2026 14:31
MILK 2%            3.49
BREAD WHEAT        2.99
BANANAS            1.25
SUBTOTAL           7.73
TAX                0.62
TOTAL              8.35
VISA ****1234      8.35
THANK YOU`;

describe('parseReceiptText', () => {
  it('finds merchant, date, total and items', () => {
    const r = parseReceiptText(RECEIPT, new Date(2026, 11, 4));
    expect(r.merchant.toLowerCase()).toContain('corner market');
    expect(r.date).toBe('2026-12-02');
    expect(r.total).toBe(835);
    expect(r.lineItems.map((l) => l.amount)).toEqual([349, 299, 125]);
  });
  it('does not mistake the subtotal for the total', () => {
    const r = parseReceiptText('SHOP\nSUBTOTAL 10.00\nTOTAL 10.80', new Date(2026, 11, 4));
    expect(r.total).toBe(1080);
  });
  it('returns nulls for unreadable text instead of guessing', () => {
    const r = parseReceiptText('~~ ## ::', new Date(2026, 11, 4));
    expect(r.total).toBeNull();
    expect(r.date).toBeNull();
  });
});
