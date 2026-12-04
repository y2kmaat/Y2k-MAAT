import { describe, expect, it } from 'vitest';
import { checkCardText, looksLikeCardNumber, validateLast4 } from './cardSafety';

describe('card safety', () => {
  it('spots full card numbers in any format', () => {
    expect(looksLikeCardNumber('4111 1111 1111 1111')).toBe(true);
    expect(looksLikeCardNumber('4111-1111-1111-1111')).toBe(true);
    expect(looksLikeCardNumber('378282246310005')).toBe(true);
    expect(looksLikeCardNumber('ends in 4821')).toBe(false);
  });
  it('blocks codes and PINs in notes', () => {
    expect(checkCardText(['CVV 123'])).toMatch(/security codes/);
    expect(checkCardText(['my pin is 0000'])).toMatch(/PINs/);
    expect(checkCardText(['groceries only'])).toBeNull();
  });
  it('only accepts exactly four digits', () => {
    expect(validateLast4('4821')).toBeNull();
    expect(validateLast4('482')).not.toBeNull();
    expect(validateLast4('48211')).not.toBeNull();
  });
});
