import type { AppData, Transaction } from '../state/types';
import { addDays, addMonths, monthKey, today, uid } from './format';

/** Example records used only to show how the app looks. All are flagged `sample: true` so they can be removed in one tap. */
export function sampleRecords(ref = today()): Omit<AppData, 'version' | 'settings'> {
  const now = new Date().toISOString();
  const m0 = monthKey(ref);
  const day = (offset: number, d: number) => `${addMonths(m0, offset)}-${String(d).padStart(2, '0')}`;
  const tx = (p: Partial<Transaction> & Pick<Transaction, 'type' | 'amount' | 'date' | 'category' | 'merchant'>): Transaction => ({
    id: uid(),
    notes: '',
    fund: 'personal',
    method: '',
    via: 'manual',
    sample: true,
    createdAt: now,
    ...p,
  });
  const transactions: Transaction[] = [];
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let off = -5; off <= 0; off++) {
    const d = (n: number) => day(off, n);
    const add = (t: Transaction) => {
      if (t.date <= ref) transactions.push(t);
    };
    add(tx({ type: 'income', amount: 340000, date: d(1), category: 'Salary', merchant: 'Employer A (sample)', method: 'Bank transfer' }));
    add(tx({ type: 'income', amount: Math.round(40000 + rnd() * 50000), date: d(14), category: 'Business income', merchant: 'Client B (sample)', fund: 'business', method: 'Cash App / Zelle / Venmo' }));
    add(tx({ type: 'expense', amount: 125000, date: d(1), category: 'Housing', merchant: 'Sample Property Co.', method: 'Bank transfer' }));
    add(tx({ type: 'expense', amount: Math.round(7000 + rnd() * 4000), date: d(15), category: 'Utilities', merchant: 'Example Energy', method: 'Card' }));
    add(tx({ type: 'expense', amount: Math.round(9000 + rnd() * 6000), date: d(6), category: 'Groceries', merchant: 'Corner Market', method: 'Card' }));
    add(tx({ type: 'expense', amount: Math.round(8000 + rnd() * 6000), date: d(20), category: 'Groceries', merchant: 'Fresh Foods (sample)', method: 'Card' }));
    add(tx({ type: 'expense', amount: Math.round(1200 + rnd() * 2000), date: d(9), category: 'Food & dining', merchant: 'Noodle Bar', method: 'Cash' }));
    add(tx({ type: 'expense', amount: Math.round(1800 + rnd() * 2500), date: d(17), category: 'Food & dining', merchant: 'Taco Spot (sample)', method: 'Card' }));
    add(tx({ type: 'expense', amount: Math.round(4000 + rnd() * 2000), date: d(11), category: 'Transport', merchant: 'Fuel Station', method: 'Card' }));
    add(tx({ type: 'expense', amount: 1599, date: d(12), category: 'Subscriptions', merchant: 'Sample Stream', method: 'Card' }));
    add(tx({ type: 'expense', amount: Math.round(3000 + rnd() * 5000), date: d(18), category: 'Business', merchant: 'Office Supply Co. (sample)', fund: 'business', method: 'Card' }));
    add(tx({ type: 'expense', amount: Math.round(2500 + rnd() * 4000), date: d(22), category: 'Kids & family', merchant: 'Kids Store (sample)', method: 'Card' }));
  }
  transactions.push(tx({ type: 'expense', amount: 2400, date: ref, category: 'Food & dining', merchant: 'Lunch spot (sample)', method: 'Cash', via: 'voice', notes: 'Spent 24 dollars on lunch today' }));

  const startYear = Number(ref.slice(0, 4));
  return {
    transactions,
    goals: [
      {
        id: uid(),
        childName: 'Child A',
        goalName: 'College fund',
        targetAmount: 4000000,
        targetDate: `${startYear + 12}-08-15`,
        startingBalance: 250000,
        assumedAnnualReturn: 0,
        contributions: [
          { id: uid(), amount: 15000, date: day(-2, 1), note: 'Monthly' },
          { id: uid(), amount: 15000, date: day(-1, 1), note: 'Monthly' },
          { id: uid(), amount: 15000, date: day(0, 1) <= ref ? day(0, 1) : ref, note: 'Monthly' },
        ],
        sample: true,
        createdAt: now,
      },
      {
        id: uid(),
        childName: 'Child B',
        goalName: 'First car',
        targetAmount: 800000,
        targetDate: `${startYear + 6}-06-01`,
        startingBalance: 50000,
        assumedAnnualReturn: 0,
        contributions: [],
        sample: true,
        createdAt: now,
      },
    ],
    cards: [
      { id: uid(), nickname: 'Everyday card (sample)', issuer: 'Example Bank', network: 'Visa', last4: '4821', notes: 'Groceries and gas', sample: true, createdAt: now },
      { id: uid(), nickname: 'Business card (sample)', issuer: 'Sample Credit Union', network: 'Mastercard', last4: '1093', notes: 'Business purchases only', sample: true, createdAt: now },
    ],
    meetings: [
      {
        id: uid(),
        title: 'Supplier check-in (sample)',
        dateTime: `${addDays(ref, -2)}T10:30`,
        attendees: ['Jordan (sample)', 'Priya (sample)'],
        notes: 'Reviewed spring order sizes and delivery dates. Prices hold through next quarter.',
        actionItems: [
          { id: uid(), text: 'Send updated order quantities', done: false },
          { id: uid(), text: 'Confirm delivery window', done: true },
        ],
        sample: true,
        createdAt: now,
      },
    ],
  };
}
