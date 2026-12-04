import { useState, type FormEvent } from 'react';
import type { Fund, LineItem, PaymentMethod, Transaction, TxType } from '../state/types';
import { PAYMENT_METHODS } from '../state/types';
import { centsToInput, isISODate, parseAmount, today, uid } from '../lib/format';
import { suggestCategory } from '../lib/categories';
import { useStore } from '../state/store';
import { Field } from './ui';

export interface TxDraft {
  type: TxType;
  amount: string;
  date: string;
  category: string;
  merchant: string;
  notes: string;
  fund: Fund;
  method: PaymentMethod | '';
  lineItems?: LineItem[];
}

export function draftFrom(t?: Partial<Transaction>): TxDraft {
  return {
    type: t?.type ?? 'expense',
    amount: t?.amount ? centsToInput(t.amount) : '',
    date: t?.date ?? today(),
    category: t?.category ?? '',
    merchant: t?.merchant ?? '',
    notes: t?.notes ?? '',
    fund: t?.fund ?? 'personal',
    method: t?.method ?? '',
    lineItems: t?.lineItems,
  };
}

type Errors = Partial<Record<'amount' | 'date' | 'category' | 'merchant', string>>;

export function validateDraft(d: TxDraft): Errors {
  const e: Errors = {};
  if (!d.amount.trim()) e.amount = 'Enter an amount.';
  else if (parseAmount(d.amount) === null) e.amount = 'Enter a positive amount like 24 or 24.50.';
  if (!isISODate(d.date)) e.date = 'Pick a valid date.';
  else if (d.date > '2100-12-31' || d.date < '1970-01-01') e.date = 'Pick a date between 1970 and 2100.';
  if (!d.category) e.category = 'Choose a category.';
  if (!d.merchant.trim()) e.merchant = d.type === 'income' ? 'Who paid you? Enter a source.' : 'Where did you spend it? Enter a merchant.';
  return e;
}

/**
 * Shared add/edit form for transactions. Also used to review scanned receipts
 * and spoken entries before they are saved.
 */
export function TransactionForm({
  initial,
  existing,
  via = 'manual',
  submitLabel,
  onSaved,
  onCancel,
}: {
  initial: TxDraft;
  existing?: Transaction;
  via?: Transaction['via'];
  submitLabel?: string;
  onSaved: (t: Transaction) => void;
  onCancel?: () => void;
}) {
  const { data, dispatch } = useStore();
  const [d, setD] = useState<TxDraft>(() => ({
    ...initial,
    category: initial.category || suggestCategory(initial.merchant + ' ' + initial.notes, initial.type, initial.type === 'income' ? data.settings.incomeCategories : data.settings.expenseCategories),
  }));
  const [errors, setErrors] = useState<Errors>({});
  const [touched, setTouched] = useState(false);
  const cats = d.type === 'income' ? data.settings.incomeCategories : data.settings.expenseCategories;
  const catOptions = d.category && !cats.includes(d.category) ? [d.category, ...cats] : cats;

  const set = <K extends keyof TxDraft>(k: K, v: TxDraft[K]) => {
    const next = { ...d, [k]: v };
    setD(next);
    if (touched) setErrors(validateDraft(next));
  };

  const switchType = (type: TxType) => {
    const list = type === 'income' ? data.settings.incomeCategories : data.settings.expenseCategories;
    const next = { ...d, type, category: list.includes(d.category) ? d.category : suggestCategory(d.merchant + ' ' + d.notes, type, list) };
    setD(next);
    if (touched) setErrors(validateDraft(next));
  };

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    setTouched(true);
    const e = validateDraft(d);
    setErrors(e);
    if (Object.keys(e).length) {
      const first = (['amount', 'date', 'category', 'merchant'] as const).find((k) => e[k]);
      (ev.currentTarget as HTMLFormElement).querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    const tx: Transaction = {
      id: existing?.id ?? uid(),
      type: d.type,
      amount: parseAmount(d.amount)!,
      date: d.date,
      category: d.category,
      merchant: d.merchant.trim(),
      notes: d.notes.trim(),
      fund: d.fund,
      method: d.method,
      lineItems: d.lineItems?.length ? d.lineItems : undefined,
      via: existing?.via ?? via,
      sample: existing?.sample,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    dispatch({ type: 'tx/upsert', tx });
    onSaved(tx);
  };

  return (
    <form className="form" onSubmit={submit} noValidate>
      <fieldset className="seg" aria-label="Type">
        <legend className="sr-only">Type</legend>
        {(['expense', 'income'] as const).map((t) => (
          <label key={t} className={`seg-opt seg-${t}${d.type === t ? ' is-on' : ''}`}>
            <input type="radio" name="type" value={t} checked={d.type === t} onChange={() => switchType(t)} />
            {t === 'expense' ? 'Expense' : 'Income'}
          </label>
        ))}
      </fieldset>

      <div className="grid-2">
        <Field label="Amount" error={errors.amount}>
          {(p) => (
            <div className="money-input">
              <input {...p} name="amount" inputMode="decimal" autoComplete="off" placeholder="0.00" value={d.amount} onChange={(e) => set('amount', e.target.value)} required />
            </div>
          )}
        </Field>
        <Field label="Date" error={errors.date}>
          {(p) => <input {...p} name="date" type="date" value={d.date} onChange={(e) => set('date', e.target.value)} required />}
        </Field>
      </div>

      <Field label={d.type === 'income' ? 'Source (who paid you)' : 'Merchant (where you spent)'} error={errors.merchant}>
        {(p) => (
          <input
            {...p}
            name="merchant"
            autoComplete="off"
            value={d.merchant}
            placeholder={d.type === 'income' ? 'e.g. Employer, client, family' : 'e.g. Corner Market'}
            onChange={(e) => set('merchant', e.target.value)}
            onBlur={() => {
              if (!initial.category && !existing && d.merchant)
                setD((x) => ({ ...x, category: x.category && x.category !== 'Other' && x.category !== 'Other income' ? x.category : suggestCategory(x.merchant + ' ' + x.notes, x.type, cats) }));
            }}
            required
          />
        )}
      </Field>

      <div className="grid-2">
        <Field label="Category" error={errors.category}>
          {(p) => (
            <select {...p} name="category" value={d.category} onChange={(e) => set('category', e.target.value)} required>
              <option value="">Choose…</option>
              {catOptions.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Paid with">
          {(p) => (
            <select {...p} name="method" value={d.method} onChange={(e) => set('method', e.target.value as PaymentMethod | '')}>
              <option value="">Not set</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          )}
        </Field>
      </div>

      <fieldset className="seg seg-small">
        <legend>Money for</legend>
        {(['personal', 'business'] as const).map((f) => (
          <label key={f} className={`seg-opt${d.fund === f ? ' is-on' : ''}`}>
            <input type="radio" name="fund" value={f} checked={d.fund === f} onChange={() => set('fund', f)} />
            {f === 'personal' ? 'Personal' : 'Business'}
          </label>
        ))}
      </fieldset>

      <Field label="Notes (optional)">
        {(p) => <textarea {...p} name="notes" rows={2} value={d.notes} onChange={(e) => set('notes', e.target.value)} />}
      </Field>

      {d.lineItems && d.lineItems.length > 0 && <LineItemsEditor items={d.lineItems} onChange={(li) => set('lineItems', li)} />}

      {touched && Object.keys(errors).length > 0 && (
        <p className="error-text" role="alert">
          Please fix the highlighted fields.
        </p>
      )}
      <div className="form-actions">
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn-primary">
          {submitLabel ?? (existing ? 'Save changes' : 'Add transaction')}
        </button>
      </div>
    </form>
  );
}

function LineItemsEditor({ items, onChange }: { items: LineItem[]; onChange: (li: LineItem[]) => void }) {
  return (
    <details className="line-items" open>
      <summary>Line items found ({items.length})</summary>
      <p className="hint">Check these against the receipt. They are saved with the expense for reference; the amount above is what counts.</p>
      <ul>
        {items.map((li, i) => (
          <li key={i}>
            <input
              aria-label={`Item ${i + 1} description`}
              value={li.description}
              onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))}
            />
            <input
              aria-label={`Item ${i + 1} price`}
              inputMode="decimal"
              defaultValue={centsToInput(li.amount)}
              onBlur={(e) => {
                const c = parseAmount(e.target.value);
                if (c !== null) onChange(items.map((x, j) => (j === i ? { ...x, amount: c } : x)));
                else e.target.value = centsToInput(li.amount);
              }}
            />
            <button type="button" className="icon-btn" aria-label={`Remove item ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))}>
              ×
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}
