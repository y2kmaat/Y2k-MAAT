import type { AppData, Contribution, Meeting, SavedCard, SavingsGoal, Settings, Transaction } from '../state/types';
import { CARD_NETWORKS, PAYMENT_METHODS } from '../state/types';
import { DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES } from './categories';
import { isISODate, uid } from './format';
import { looksLikeCardNumber } from './cardSafety';

export const STORAGE_KEY = 'y2klife:data:v1';

export function emptyData(): AppData {
  return {
    version: 1,
    settings: {
      currency: 'USD',
      openingBalance: 0,
      expenseCategories: [...DEFAULT_EXPENSE_CATEGORIES],
      incomeCategories: [...DEFAULT_INCOME_CATEGORIES],
    },
    transactions: [],
    goals: [],
    cards: [],
    meetings: [],
  };
}

const str = (v: unknown, max = 2000) => (typeof v === 'string' ? v.slice(0, max) : '');
const cents = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : 0);
const posCents = (v: unknown) => Math.max(0, cents(v));
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});
const stamp = (v: unknown) => (typeof v === 'string' ? v : new Date().toISOString());

/**
 * Accepts anything (stored data, an imported backup) and returns well-formed AppData.
 * Invalid records are dropped rather than crashing the app; card records are
 * re-checked so no full card number can ever be loaded from a backup.
 */
export function sanitize(input: unknown): AppData {
  const base = emptyData();
  const o = obj(input);
  const s = obj(o.settings);
  const settings: Settings = {
    currency: typeof s.currency === 'string' && /^[A-Z]{3}$/.test(s.currency) ? s.currency : 'USD',
    openingBalance: cents(s.openingBalance),
    expenseCategories: arr(s.expenseCategories).filter((c): c is string => typeof c === 'string' && !!c.trim()).slice(0, 60),
    incomeCategories: arr(s.incomeCategories).filter((c): c is string => typeof c === 'string' && !!c.trim()).slice(0, 60),
  };
  if (!settings.expenseCategories.length) settings.expenseCategories = base.settings.expenseCategories;
  if (!settings.incomeCategories.length) settings.incomeCategories = base.settings.incomeCategories;

  const transactions: Transaction[] = [];
  for (const r of arr(o.transactions).map(obj)) {
    const amount = posCents(r.amount);
    if (!amount || !isISODate(r.date) || (r.type !== 'income' && r.type !== 'expense')) continue;
    transactions.push({
      id: str(r.id, 80) || uid(),
      type: r.type,
      amount,
      date: r.date,
      category: str(r.category, 60) || (r.type === 'income' ? 'Other income' : 'Other'),
      merchant: str(r.merchant, 120),
      notes: str(r.notes),
      fund: r.fund === 'business' ? 'business' : 'personal',
      method: (PAYMENT_METHODS as readonly string[]).includes(r.method as string) ? (r.method as Transaction['method']) : '',
      lineItems: arr(r.lineItems)
        .map(obj)
        .map((li) => ({ description: str(li.description, 80), amount: posCents(li.amount) }))
        .filter((li) => li.description && li.amount)
        .slice(0, 50),
      via: r.via === 'scan' || r.via === 'voice' ? r.via : 'manual',
      sample: r.sample === true || undefined,
      createdAt: stamp(r.createdAt),
    });
  }

  const goals: SavingsGoal[] = [];
  for (const r of arr(o.goals).map(obj)) {
    if (!isISODate(r.targetDate) || !posCents(r.targetAmount)) continue;
    const contributions: Contribution[] = arr(r.contributions)
      .map(obj)
      .filter((c) => posCents(c.amount) > 0 && isISODate(c.date))
      .map((c) => ({ id: str(c.id, 80) || uid(), amount: posCents(c.amount), date: c.date as string, note: str(c.note, 200) }));
    goals.push({
      id: str(r.id, 80) || uid(),
      childName: str(r.childName, 80),
      goalName: str(r.goalName, 120) || 'Savings goal',
      targetAmount: posCents(r.targetAmount),
      targetDate: r.targetDate,
      startingBalance: posCents(r.startingBalance),
      assumedAnnualReturn: typeof r.assumedAnnualReturn === 'number' && r.assumedAnnualReturn >= 0 && r.assumedAnnualReturn <= 20 ? r.assumedAnnualReturn : 0,
      contributions,
      sample: r.sample === true || undefined,
      createdAt: stamp(r.createdAt),
    });
  }

  const cards: SavedCard[] = [];
  for (const r of arr(o.cards).map(obj)) {
    const last4 = str(r.last4, 5);
    const notes = str(r.notes, 300);
    const nickname = str(r.nickname, 60);
    if (!/^\d{4}$/.test(last4) || !nickname) continue;
    if ([nickname, notes, str(r.issuer, 60)].some(looksLikeCardNumber)) continue;
    cards.push({
      id: str(r.id, 80) || uid(),
      nickname,
      issuer: str(r.issuer, 60),
      network: (CARD_NETWORKS as readonly string[]).includes(r.network as string) ? (r.network as SavedCard['network']) : 'Other',
      last4,
      notes,
      sample: r.sample === true || undefined,
      createdAt: stamp(r.createdAt),
    });
  }

  const meetings: Meeting[] = [];
  for (const r of arr(o.meetings).map(obj)) {
    const title = str(r.title, 160);
    const dateTime = str(r.dateTime, 16);
    if (!title || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(dateTime)) continue;
    meetings.push({
      id: str(r.id, 80) || uid(),
      title,
      dateTime,
      attendees: arr(r.attendees).filter((a): a is string => typeof a === 'string' && !!a.trim()).map((a) => a.slice(0, 80)).slice(0, 50),
      notes: str(r.notes, 20000),
      actionItems: arr(r.actionItems)
        .map(obj)
        .filter((a) => str(a.text).trim())
        .map((a) => ({ id: str(a.id, 80) || uid(), text: str(a.text, 300), done: a.done === true })),
      sample: r.sample === true || undefined,
      createdAt: stamp(r.createdAt),
    });
  }

  return { version: 1, settings, transactions, goals, cards, meetings };
}

export type LoadResult = { data: AppData; firstRun: boolean; error?: string };

export function loadData(storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): LoadResult {
  if (!storage) return { data: emptyData(), firstRun: true, error: 'This browser is blocking local storage, so changes will be lost when you close the page.' };
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { data: emptyData(), firstRun: true };
    return { data: sanitize(JSON.parse(raw)), firstRun: false };
  } catch {
    return { data: emptyData(), firstRun: false, error: "Your saved data couldn't be read, so the app started empty. If you have a backup file, restore it in Settings." };
  }
}

export function saveData(data: AppData, storage: Pick<Storage, 'setItem'> | undefined = safeStorage()): string | null {
  if (!storage) return 'Local storage is unavailable in this browser, so changes are not being saved.';
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
    return null;
  } catch {
    return 'Saving failed. Your browser storage may be full or turned off. Export a backup from Settings.';
  }
}

export function clearData(storage: Pick<Storage, 'removeItem'> | undefined = safeStorage()) {
  try {
    storage?.removeItem(STORAGE_KEY);
  } catch {
    /* nothing to clear */
  }
}

function safeStorage(): Storage | undefined {
  try {
    if (typeof window === 'undefined') return undefined;
    const k = '__y2k_probe__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    return window.localStorage;
  } catch {
    return undefined;
  }
}
