import type { Cents, Fund, ISODate, PaymentMethod, TxType } from '../state/types';
import { addDays, isISODate, parseISODate, toISODate } from './format';
import { suggestCategory } from './categories';

/* ------------------------------------------------------------------ */
/* Numbers                                                             */
/* ------------------------------------------------------------------ */

const SMALL: Record<string, number> = {
  zero: 0, a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};
const SCALE: Record<string, number> = { hundred: 100, thousand: 1000, grand: 1000, million: 1_000_000 };

/** "twenty four" → 24, "a hundred and fifty" → 150, "two thousand five hundred" → 2500. */
export function wordsToNumber(words: string): number | null {
  const tokens = words.toLowerCase().replace(/-/g, ' ').split(/\s+/).filter((t) => t && t !== 'and');
  if (!tokens.length) return null;
  let total = 0;
  let current = 0;
  let seen = false;
  for (const t of tokens) {
    if (t in SMALL) {
      current += SMALL[t];
      seen = true;
    } else if (t in SCALE) {
      if (!seen && current === 0) current = 1;
      if (SCALE[t] === 100) current *= 100;
      else {
        total += current * SCALE[t];
        current = 0;
      }
      seen = true;
    } else return null;
  }
  return seen ? total + current : null;
}

const NUMBER_WORD = '(?:zero|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|grand|million)';
const WORD_RUN = `${NUMBER_WORD}(?:[\\s-]+(?:and[\\s-]+)?${NUMBER_WORD})*`;

/**
 * Finds the money amount in a sentence. Understands "$24.50", "24 dollars", "24 bucks",
 * "twenty four dollars", "24 dollars and 50 cents", "1,200" and "1.5k".
 */
export function extractAmount(text: string): { cents: Cents; match: string } | null {
  const t = text.toLowerCase();

  let m = t.match(/\$\s?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?/);
  if (m) return { cents: toCents(m[1], m[2]), match: m[0] };

  m = t.match(/(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?\s*(k)\b/);
  if (m) return { cents: Math.round(parseFloat(m[1].replace(/,/g, '') + '.' + (m[2] ?? '0')) * 100_000), match: m[0] };

  m = t.match(/(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?\s*(?:dollars?|bucks|usd)(?:\s+and\s+(\d{1,2})\s*cents?)?/);
  if (m) return { cents: toCents(m[1], m[2]) + (m[3] ? parseInt(m[3], 10) : 0), match: m[0] };

  const wordRe = new RegExp(`\\b(${WORD_RUN})\\s+(?:dollars?|bucks)(?:\\s+and\\s+(${WORD_RUN}|\\d{1,2})\\s+cents?)?`);
  m = t.match(wordRe);
  if (m) {
    const dollars = wordsToNumber(m[1]);
    if (dollars !== null) {
      const centsPart = m[2] ? (/^\d+$/.test(m[2]) ? parseInt(m[2], 10) : wordsToNumber(m[2]) ?? 0) : 0;
      return { cents: dollars * 100 + centsPart, match: m[0] };
    }
  }

  // A bare number as a last resort ("spent 24 on lunch"), skipping things that look like dates or times.
  const bare = [...t.matchAll(/(?<![\d/:.])(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?(?![\d/:]|\s*(?:am|pm|st|nd|rd|th|o'?clock|minutes?|hours?|days?|weeks?)\b)/g)];
  for (const b of bare) {
    const cents = toCents(b[1], b[2]);
    if (cents > 0) return { cents, match: b[0] };
  }
  return null;
}

function toCents(whole: string, frac?: string): Cents {
  const n = parseInt(whole.replace(/,/g, ''), 10);
  const f = frac ? parseInt(frac.padEnd(2, '0'), 10) : 0;
  return n * 100 + f;
}

/* ------------------------------------------------------------------ */
/* Dates                                                               */
/* ------------------------------------------------------------------ */

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

/**
 * Finds a date in natural speech relative to `ref`. Past-leaning: "Friday" means the most
 * recent Friday (things you spent or received have already happened) unless `future` is set.
 */
export function extractDate(text: string, ref: ISODate, future = false): ISODate | null {
  const t = text.toLowerCase();
  if (/\b(today|tonight|this morning|this afternoon|this evening|just now)\b/.test(t)) return ref;
  if (/\bday before yesterday\b/.test(t)) return addDays(ref, -2);
  if (/\byesterday\b/.test(t)) return addDays(ref, -1);
  if (/\btomorrow\b/.test(t)) return addDays(ref, 1);

  let m = t.match(/\b(\d+|a|one|two|three|four|five|six|seven)\s+(day|week)s?\s+ago\b/);
  if (m) {
    const n = /^\d+$/.test(m[1]) ? parseInt(m[1], 10) : wordsToNumber(m[1]) ?? 1;
    return addDays(ref, -(m[2] === 'week' ? n * 7 : n));
  }

  m = t.match(/\b(last|this|next|on)?\s*(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/);
  if (m) {
    const target = WEEKDAYS.indexOf(m[2]);
    const cur = parseISODate(ref).getDay();
    const goForward = future || m[1] === 'next';
    if (goForward) {
      let diff = (target - cur + 7) % 7;
      if (diff === 0 || m[1] === 'next') diff = diff === 0 ? 7 : diff;
      return addDays(ref, diff);
    }
    let diff = (cur - target + 7) % 7;
    if (m[1] === 'last' && diff === 0) diff = 7;
    return addDays(ref, -diff);
  }

  const refDate = parseISODate(ref);
  m = t.match(/\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\b/);
  if (m) {
    const mi = MONTHS.findIndex((name) => name.startsWith(m![1].slice(0, 3)));
    return resolveMonthDay(refDate, mi, parseInt(m[2], 10), m[3] ? parseInt(m[3], 10) : undefined, future);
  }
  m = t.match(/\bthe\s+(\d{1,2})(?:st|nd|rd|th)\b/);
  if (m) {
    const day = parseInt(m[1], 10);
    let d = new Date(refDate.getFullYear(), refDate.getMonth(), day);
    if (!future && toISODate(d) > ref) d = new Date(refDate.getFullYear(), refDate.getMonth() - 1, day);
    if (future && toISODate(d) < ref) d = new Date(refDate.getFullYear(), refDate.getMonth() + 1, day);
    return d.getDate() === day ? toISODate(d) : null;
  }
  m = t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (m) {
    const year = m[3] ? (m[3].length === 2 ? 2000 + parseInt(m[3], 10) : parseInt(m[3], 10)) : undefined;
    return resolveMonthDay(refDate, parseInt(m[1], 10) - 1, parseInt(m[2], 10), year, future);
  }
  m = t.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (m && isISODate(m[1])) return m[1];
  return null;
}

function resolveMonthDay(ref: Date, month: number, day: number, year: number | undefined, future: boolean): ISODate | null {
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  let y = year ?? ref.getFullYear();
  let d = new Date(y, month, day);
  if (d.getMonth() !== month) return null;
  if (year === undefined) {
    if (!future && d > ref) d = new Date(--y, month, day);
    if (future && toISODate(d) < toISODate(ref)) d = new Date(++y, month, day);
  }
  return toISODate(d);
}

/* ------------------------------------------------------------------ */
/* Transactions                                                        */
/* ------------------------------------------------------------------ */

export interface ParsedTransaction {
  type: TxType;
  amount: Cents | null;
  date: ISODate;
  category: string;
  merchant: string;
  fund: Fund;
  method: PaymentMethod | '';
  notes: string;
  /** Fields the parser could not find and the person should fill in. */
  missing: Array<'amount' | 'merchant'>;
}

const STOP = '(?:today|tonight|yesterday|tomorrow|this|last|on|at|for|with|using|via|in|from|to|and|but|cash|card|business|personal|account|\\$|\\d)';

function capitalize(s: string) {
  return s.replace(/\b([a-z])/g, (c) => c.toUpperCase());
}

function grabName(t: string, re: RegExp): string {
  const m = t.match(re);
  if (!m) return '';
  const name = m[1].replace(/['’]s\s*$/, '').trim().replace(/[.,!?]+$/, '');
  if (!name || /^\d/.test(name) || name.split(/\s+/).length > 5) return '';
  return name;
}

export function parseTransactionText(text: string, ref: ISODate, categories: { expense: string[]; income: string[] }): ParsedTransaction {
  const raw = text.trim();
  const t = ` ${raw.toLowerCase()} `;

  const incomeWords = /\b(got|received|receive|earned|made|paid me|pays me|gave me|give me|sent me|sold|deposit|deposited|income|refund(?:ed)?|cash ?back|tips?)\b/;
  const expenseWords = /\b(spent|spend|paid|pay|bought|buy|purchased?|cost|charged|owe|tipped)\b/;
  let type: TxType = 'expense';
  if (incomeWords.test(t) && !/\b(spent|spend|bought|purchased?)\b/.test(t)) type = 'income';
  if (/\bpaid (?:for|to)\b/.test(t) || (/\bpaid\b/.test(t) && !/\bpaid me\b/.test(t) && !/\b(got|received)\b/.test(t))) type = 'expense';
  if (!incomeWords.test(t) && !expenseWords.test(t) && /\bfrom\b/.test(t)) type = 'income';

  const amount = extractAmount(raw);
  const withoutAmount = amount ? t.replace(amount.match, ' ') : t;

  const nameChars = "([a-z0-9&'’.\\- ]+?)";
  const end = `(?=\\s+${STOP}\\b|[,.!?]|\\s*$)`;
  let merchant = '';
  if (type === 'income') {
    merchant =
      grabName(withoutAmount, new RegExp(`\\bfrom\\s+${nameChars}${end}`)) ||
      grabName(withoutAmount, new RegExp(`^\\s*${nameChars}\\s+(?:paid|gave|sent)\\s+me\\b`)) ||
      grabName(withoutAmount, new RegExp(`\\bfor\\s+${nameChars}${end}`));
  } else {
    merchant =
      grabName(withoutAmount, new RegExp(`\\bat\\s+${nameChars}${end}`)) ||
      grabName(withoutAmount, new RegExp(`\\bpaid\\s+(?:to\\s+)?(?!for\\b)${nameChars}${end}`)) ||
      grabName(withoutAmount, new RegExp(`\\bfrom\\s+${nameChars}${end}`)) ||
      grabName(withoutAmount, new RegExp(`\\b(?:on|for)\\s+(?:some\\s+|a\\s+|an\\s+|the\\s+|my\\s+)?${nameChars}${end}`));
  }
  merchant = capitalize(merchant.replace(/^(the|a|an|my|some)\s+/, ''));

  const date = extractDate(raw, ref) ?? ref;
  const list = type === 'income' ? categories.income : categories.expense;
  const category = suggestCategory(raw, type, list);
  const fund: Fund = /\b(business|biz|company|work account)\b/.test(t) ? 'business' : 'personal';

  let method: PaymentMethod | '' = '';
  if (/\b(cash ?app|zelle|venmo|paypal)\b/.test(t)) method = 'Cash App / Zelle / Venmo';
  else if (/\bcash\b/.test(t)) method = 'Cash';
  else if (/\b(card|credit|debit|visa|mastercard|amex)\b/.test(t)) method = 'Card';
  else if (/\b(check|cheque)\b/.test(t)) method = 'Check';
  else if (/\b(transfer|wire|direct deposit)\b/.test(t)) method = 'Bank transfer';

  const missing: ParsedTransaction['missing'] = [];
  if (!amount || amount.cents <= 0) missing.push('amount');
  if (!merchant) missing.push('merchant');

  return { type, amount: amount && amount.cents > 0 ? amount.cents : null, date, category, merchant, fund, method, notes: raw, missing };
}

/* ------------------------------------------------------------------ */
/* Meetings                                                            */
/* ------------------------------------------------------------------ */

export interface ParsedMeeting {
  title: string;
  dateTime: string;
  attendees: string[];
  notes: string;
  actionItems: string[];
}

const ACTION_RE = /\b(need(?:s)? to|have to|has to|must|follow up|follow-up|action item|to-?do|remember to|i will|i'll|we will|we'll|he will|she will|they will|going to|send|schedule|call|email|book|finish|prepare|review)\b/i;

/** Splits spoken meeting notes into a title, attendees, notes and action items. */
export function parseMeetingText(text: string, now: Date = new Date()): ParsedMeeting {
  const raw = text.trim().replace(/\s+/g, ' ');
  const sentences = raw
    .split(/(?<=[.!?])\s+|\s+(?:then|also|and then)\s+|\s*;\s*/i)
    .map((s) => s.trim().replace(/[.!?]+$/, ''))
    .filter(Boolean);

  const attendees: string[] = [];
  const withM = raw.match(/\bwith\s+((?:[A-Z][\w'’-]+(?:\s+[A-Z][\w'’-]+)?)(?:\s*(?:,\s*(?:and\s+)?|\s+and\s+)(?:[A-Z][\w'’-]+(?:\s+[A-Z][\w'’-]+)?))*)/);
  if (withM) for (const n of withM[1].split(/\s*,\s*(?:and\s+)?|\s+and\s+/)) if (n && !attendees.includes(n)) attendees.push(n);

  const actionItems: string[] = [];
  const noteParts: string[] = [];
  for (const s of sentences) {
    const cleaned = s.replace(/^(?:action items?|to-?do|todo)\s*[:,-]?\s*/i, '');
    if (ACTION_RE.test(s) && !/^(?:meeting|met)\b/i.test(s)) actionItems.push(cleaned.charAt(0).toUpperCase() + cleaned.slice(1));
    else noteParts.push(s.charAt(0).toUpperCase() + s.slice(1) + '.');
  }

  let title = '';
  const about = raw.match(/\b(?:meeting|call|sync|chat)\s+(?:about|on|for|regarding)\s+([^.,;!?]+?)(?=\s+with\b|[.,;!?]|$)/i);
  const topic = about ?? raw.match(/\b(?:about|regarding|re:)\s+([^.,;!?]+?)(?=\s+with\b|[.,;!?]|$)/i);
  if (topic) title = topic[1].replace(/^(?:the|our|a|an)\s+/i, '');
  else if (attendees.length) title = `Meeting with ${attendees.join(', ')}`;
  else title = sentences[0]?.split(' ').slice(0, 7).join(' ') ?? 'Meeting';
  title = title.charAt(0).toUpperCase() + title.slice(1);

  const ref = toISODate(now);
  const date = extractDate(raw, ref, false) ?? ref;
  let hours = now.getHours();
  let minutes = now.getMinutes() < 30 ? 0 : 30;
  const tm = raw.toLowerCase().match(/\bat\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?/);
  if (tm) {
    hours = parseInt(tm[1], 10) % 12;
    if (tm[3]?.startsWith('p') || (!tm[3] && hours > 0 && hours < 8)) hours += 12;
    if (tm[3]?.startsWith('a') && hours === 12) hours = 0;
    minutes = tm[2] ? parseInt(tm[2], 10) : 0;
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    title: title.slice(0, 120),
    dateTime: `${date}T${pad(hours)}:${pad(minutes)}`,
    attendees,
    notes: noteParts.join(' '),
    actionItems,
  };
}
