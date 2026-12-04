export const DEFAULT_EXPENSE_CATEGORIES = [
  'Food & dining',
  'Groceries',
  'Housing',
  'Utilities',
  'Transport',
  'Shopping',
  'Health',
  'Kids & family',
  'Entertainment',
  'Subscriptions',
  'Business',
  'Other',
];

export const DEFAULT_INCOME_CATEGORIES = ['Salary', 'Business income', 'Gift', 'Refund', 'Side hustle', 'Other income'];

/** Keyword hints used by the voice and receipt parsers to suggest a category. */
const HINTS: Array<[RegExp, string]> = [
  [/\b(lunch|dinner|breakfast|brunch|coffee|cafe|café|restaurant|pizza|burger|tacos?|wings|chipotle|mcdonald'?s?|starbucks|subway|wendy'?s|popeyes|food|snacks?|drinks?|bar|takeout|doordash|uber ?eats|grubhub)\b/i, 'Food & dining'],
  [/\b(groceries|grocery|supermarket|walmart|kroger|aldi|publix|costco|whole foods|trader joe'?s?|safeway|market)\b/i, 'Groceries'],
  [/\b(rent|mortgage|landlord)\b/i, 'Housing'],
  [/\b(electric|electricity|water|gas bill|internet|wifi|phone bill|utility|utilities)\b/i, 'Utilities'],
  [/\b(gas|fuel|uber|lyft|taxi|bus|train|metro|parking|toll|car wash|shell|chevron|exxon|bp)\b/i, 'Transport'],
  [/\b(clothes|shoes|amazon|target|mall|shopping|sneakers|outfit)\b/i, 'Shopping'],
  [/\b(pharmacy|doctor|dentist|medicine|cvs|walgreens|hospital|gym)\b/i, 'Health'],
  [/\b(kids?|child|children|daycare|school|tuition|diapers|toys?|baby)\b/i, 'Kids & family'],
  [/\b(movies?|cinema|concert|tickets?|game|games|netflix show|club)\b/i, 'Entertainment'],
  [/\b(netflix|spotify|hulu|subscription|apple music|youtube premium|icloud|disney\+?)\b/i, 'Subscriptions'],
  [/\b(office|supplies|printer|ink|software|client|inventory|wholesale|business)\b/i, 'Business'],
];

const INCOME_HINTS: Array<[RegExp, string]> = [
  [/\b(salary|paycheck|pay check|wages|payroll|direct deposit)\b/i, 'Salary'],
  [/\b(client|invoice|customer|sale|sold|business)\b/i, 'Business income'],
  [/\b(gift|gave me|birthday)\b/i, 'Gift'],
  [/\b(refund|return|cash ?back)\b/i, 'Refund'],
  [/\b(side hustle|gig|freelance|tips?)\b/i, 'Side hustle'],
];

export function suggestCategory(text: string, type: 'income' | 'expense', available: string[]): string {
  const hints = type === 'income' ? INCOME_HINTS : HINTS;
  for (const [re, cat] of hints) if (re.test(text) && available.includes(cat)) return cat;
  const fallback = type === 'income' ? 'Other income' : 'Other';
  return available.includes(fallback) ? fallback : available[available.length - 1] ?? fallback;
}
