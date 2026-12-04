import type { Cents, ISODate, LineItem } from '../state/types';
import { isISODate, toISODate } from './format';

export interface ParsedReceipt {
  merchant: string;
  date: ISODate | null;
  total: Cents | null;
  lineItems: LineItem[];
}

const MONEY = /(-?\$?\s?\d{1,3}(?:[,.]\d{3})*[.,]\d{2})\s*[A-Z]?\s*$/;
const SKIP_ITEM = /\b(sub\s*-?total|total|tax|vat|gst|hst|change|cash|card|visa|mastercard|amex|debit|credit|tender|balance|amount due|tip|gratuity|savings|discount|coupon|points|auth|approval|ref|account|acct)\b/i;
const NOT_MERCHANT = /\b(receipt|invoice|welcome|thank|store\s*#|tel|phone|www\.|\.com|order|cashier|server|table|guest|date|time|transaction)\b/i;

function toCents(s: string): Cents | null {
  let v = s.replace(/[$\s]/g, '');
  // OCR often reads "1,234.56" or "1.234,56"; the last separator is the decimal point.
  const last = Math.max(v.lastIndexOf('.'), v.lastIndexOf(','));
  if (last >= 0) v = v.slice(0, last).replace(/[.,]/g, '') + '.' + v.slice(last + 1);
  const n = parseFloat(v);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

export function findReceiptDate(text: string, ref: Date = new Date()): ISODate | null {
  const candidates: ISODate[] = [];
  const push = (y: number, m: number, d: number) => {
    if (y < 100) y += 2000;
    const s = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    if (isISODate(s) && y > 1990 && s <= toISODate(new Date(ref.getFullYear() + 1, 0, 1))) candidates.push(s);
  };
  for (const m of text.matchAll(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/g)) push(+m[1], +m[2], +m[3]);
  for (const m of text.matchAll(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/g)) {
    const a = +m[1], b = +m[2], y = +m[3];
    if (a > 12 && b <= 12) push(y, b, a); // day-first
    else push(y, a, b); // US month-first
  }
  for (const m of text.matchAll(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2}),?\s+(\d{2,4})\b/gi))
    push(+m[3], MONTHS.indexOf(m[1].toLowerCase()) + 1, +m[2]);
  for (const m of text.matchAll(/\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?\s+(\d{2,4})\b/gi))
    push(+m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, +m[1]);
  return candidates[0] ?? null;
}

/** Turns raw OCR text from a receipt into likely merchant, date, total and line items. */
export function parseReceiptText(text: string, ref: Date = new Date()): ParsedReceipt {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 1);

  // Merchant: the first line near the top that is mostly letters and not boilerplate.
  let merchant = '';
  for (const l of lines.slice(0, 6)) {
    const letters = (l.match(/[a-z]/gi) ?? []).length;
    if (letters >= 3 && letters / l.length > 0.5 && !NOT_MERCHANT.test(l) && !MONEY.test(l)) {
      merchant = l.replace(/[^\w&'’ .-]/g, '').trim();
      break;
    }
  }
  merchant = merchant
    .toLowerCase()
    .replace(/\b([a-z])/g, (c) => c.toUpperCase())
    .slice(0, 60);

  // Total: prefer a line saying TOTAL (not subtotal); otherwise "amount due"/"balance"; otherwise the largest amount.
  let total: Cents | null = null;
  const amountOn = (l: string) => {
    const m = l.match(MONEY);
    return m ? toCents(m[1]) : null;
  };
  const totalLines = lines.filter((l) => /\btotal\b/i.test(l) && !/\bsub\s*-?total\b/i.test(l) && !/\btotal\s+(savings|discount|items?|qty)\b/i.test(l));
  for (const l of totalLines) {
    const v = amountOn(l);
    if (v !== null && v > 0) total = total === null ? v : Math.max(total, v);
  }
  if (total === null) {
    for (const l of lines) if (/\b(amount due|balance due|grand total|total due)\b/i.test(l)) total = amountOn(l) ?? total;
  }
  const allAmounts = lines.map(amountOn).filter((v): v is Cents => v !== null && v > 0);
  if (total === null && allAmounts.length) total = Math.max(...allAmounts);

  // Line items: "description ... 4.99" lines that are not totals, tax or payment lines.
  const lineItems: LineItem[] = [];
  for (const l of lines) {
    if (SKIP_ITEM.test(l)) continue;
    const m = l.match(MONEY);
    if (!m) continue;
    const desc = l
      .slice(0, l.length - m[0].length)
      .replace(/^\d+\s*[x@]?\s*/i, '')
      .replace(/[^\w&'’ .%/-]/g, '')
      .trim();
    const amt = toCents(m[1]);
    if (desc.length >= 2 && /[a-z]{2}/i.test(desc) && amt !== null && amt > 0 && (total === null || amt <= total)) {
      lineItems.push({ description: desc.slice(0, 60), amount: amt });
    }
    if (lineItems.length >= 25) break;
  }

  return { merchant, date: findReceiptDate(text, ref), total, lineItems };
}
