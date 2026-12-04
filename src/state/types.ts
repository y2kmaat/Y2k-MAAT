/** All money amounts are stored as integer cents to avoid floating-point drift. */
export type Cents = number;
/** Calendar date in local time, `YYYY-MM-DD`. */
export type ISODate = string;

export type TxType = 'income' | 'expense';
export type Fund = 'personal' | 'business';

export const PAYMENT_METHODS = ['Cash', 'Card', 'Bank transfer', 'Check', 'Cash App / Zelle / Venmo', 'Other'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface LineItem {
  description: string;
  amount: Cents;
}

export interface Transaction {
  id: string;
  type: TxType;
  amount: Cents;
  date: ISODate;
  category: string;
  /** Merchant for expenses, source for income. */
  merchant: string;
  notes: string;
  fund: Fund;
  method: PaymentMethod | '';
  lineItems?: LineItem[];
  /** How the record was created, shown as a small tag. */
  via?: 'manual' | 'scan' | 'voice';
  sample?: boolean;
  createdAt: string;
}

export interface Contribution {
  id: string;
  amount: Cents;
  date: ISODate;
  note: string;
}

export interface SavingsGoal {
  id: string;
  childName: string;
  goalName: string;
  targetAmount: Cents;
  targetDate: ISODate;
  startingBalance: Cents;
  /** Assumed yearly growth used only for the estimate, as a percentage (e.g. 4 = 4%). */
  assumedAnnualReturn: number;
  contributions: Contribution[];
  sample?: boolean;
  createdAt: string;
}

export const CARD_NETWORKS = ['Visa', 'Mastercard', 'American Express', 'Discover', 'Debit', 'Store card', 'Other'] as const;
export type CardNetwork = (typeof CARD_NETWORKS)[number];

/** A reference record only. Never holds a full card number, security code, PIN or login. */
export interface SavedCard {
  id: string;
  nickname: string;
  issuer: string;
  network: CardNetwork;
  last4: string;
  notes: string;
  sample?: boolean;
  createdAt: string;
}

export interface ActionItem {
  id: string;
  text: string;
  done: boolean;
}

export interface Meeting {
  id: string;
  title: string;
  /** Local date-time, `YYYY-MM-DDTHH:mm`. */
  dateTime: string;
  attendees: string[];
  notes: string;
  actionItems: ActionItem[];
  sample?: boolean;
  createdAt: string;
}

export interface Settings {
  currency: string;
  /** Money you already had before tracking started; counts toward the balance. */
  openingBalance: Cents;
  expenseCategories: string[];
  incomeCategories: string[];
}

export interface AppData {
  version: 1;
  settings: Settings;
  transactions: Transaction[];
  goals: SavingsGoal[];
  cards: SavedCard[];
  meetings: Meeting[];
}
