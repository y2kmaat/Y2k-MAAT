import { useEffect, useMemo, useState } from 'react';
import type { Transaction } from '../state/types';
import { useStore } from '../state/store';
import { formatDate, monthKey, monthLabel } from '../lib/format';
import { TransactionForm, draftFrom } from '../components/TransactionForm';
import { TxRow } from '../components/TxRow';
import { Icon } from '../components/Icon';
import { EmptyState, Modal, PageHeader, useUI } from '../components/ui';

export function Transactions({ query }: { query: URLSearchParams }) {
  const { data, dispatch, money } = useStore();
  const { toast, confirm } = useUI();
  const [q, setQ] = useState('');
  const [type, setType] = useState<'all' | 'income' | 'expense'>('all');
  const [category, setCategory] = useState(query.get('category') ?? 'all');
  const [month, setMonth] = useState(query.get('month') ?? 'all');
  const [fund, setFund] = useState<'all' | 'personal' | 'business'>('all');
  const [method, setMethod] = useState('all');
  const [editing, setEditing] = useState<Transaction | 'new' | null>(query.get('new') ? 'new' : null);

  useEffect(() => {
    if (query.get('new')) setEditing('new');
    if (query.get('category')) setCategory(query.get('category')!);
    if (query.get('month')) setMonth(query.get('month')!);
  }, [query]);

  const months = useMemo(() => [...new Set(data.transactions.map((t) => monthKey(t.date)))].sort().reverse(), [data.transactions]);
  const allCats = useMemo(
    () => [...new Set([...data.settings.expenseCategories, ...data.settings.incomeCategories, ...data.transactions.map((t) => t.category)])],
    [data],
  );

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return data.transactions
      .filter(
        (t) =>
          (type === 'all' || t.type === type) &&
          (category === 'all' || t.category === category) &&
          (month === 'all' || monthKey(t.date) === month) &&
          (fund === 'all' || t.fund === fund) &&
          (method === 'all' || t.method === method) &&
          (!needle || [t.merchant, t.category, t.notes, t.method, String(t.amount / 100)].some((s) => s.toLowerCase().includes(needle))),
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [data.transactions, q, type, category, month, fund, method]);

  const sums = list.reduce((s, t) => (t.type === 'income' ? { ...s, inc: s.inc + t.amount } : { ...s, exp: s.exp + t.amount }), { inc: 0, exp: 0 });
  const filtered = q || type !== 'all' || category !== 'all' || month !== 'all' || fund !== 'all' || method !== 'all';

  const close = () => {
    setEditing(null);
    if (query.get('new')) history.replaceState(null, '', '#/transactions');
  };

  const remove = async (t: Transaction) => {
    const ok = await confirm({
      title: 'Delete this transaction?',
      body: (
        <p>
          {t.merchant}, {money(t.amount)} on {formatDate(t.date)}. This can't be undone.
        </p>
      ),
      confirmLabel: 'Delete',
      danger: true,
    });
    if (ok) {
      dispatch({ type: 'tx/delete', id: t.id });
      toast('Transaction deleted.');
    }
  };

  return (
    <div className="page">
      <PageHeader
        title="Income & expenses"
        subtitle="Everything you've earned and spent. Tap a row's pencil to edit."
        actions={
          <button className="btn btn-primary" onClick={() => setEditing('new')}>
            <Icon name="plus" size={18} /> Add
          </button>
        }
      />

      <section className="filters card" aria-label="Search and filters">
        <div className="search">
          <Icon name="search" size={18} />
          <label htmlFor="tx-search" className="sr-only">
            Search transactions
          </label>
          <input id="tx-search" type="search" placeholder="Search merchant, notes, amount…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="filter-row">
          <label>
            <span>Type</span>
            <select value={type} onChange={(e) => setType(e.target.value as typeof type)}>
              <option value="all">All</option>
              <option value="income">Income</option>
              <option value="expense">Expenses</option>
            </select>
          </label>
          <label>
            <span>Month</span>
            <select value={month} onChange={(e) => setMonth(e.target.value)}>
              <option value="all">All time</option>
              {month !== 'all' && !months.includes(month) && <option value={month}>{monthLabel(month)}</option>}
              {months.map((m) => (
                <option key={m} value={m}>
                  {monthLabel(m)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Category</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="all">All</option>
              {allCats.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Money for</span>
            <select value={fund} onChange={(e) => setFund(e.target.value as typeof fund)}>
              <option value="all">All</option>
              <option value="personal">Personal</option>
              <option value="business">Business</option>
            </select>
          </label>
          <label>
            <span>Paid with</span>
            <select value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="all">Any</option>
              {['Cash', 'Card', 'Bank transfer', 'Check', 'Cash App / Zelle / Venmo', 'Other'].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
        </div>
        {filtered && (
          <button
            className="link-btn"
            onClick={() => {
              setQ('');
              setType('all');
              setCategory('all');
              setMonth('all');
              setFund('all');
              setMethod('all');
            }}
          >
            Clear filters
          </button>
        )}
      </section>

      <p className="result-sum" aria-live="polite">
        {list.length} {list.length === 1 ? 'entry' : 'entries'} · <span className="amt-income">in {money(sums.inc)}</span> · <span className="amt-expense">out {money(sums.exp)}</span>
      </p>

      <section className="card">
        {list.length ? (
          <ul className="tx-list">
            {list.map((t) => (
              <TxRow key={t.id} t={t} onEdit={() => setEditing(t)} onDelete={() => remove(t)} />
            ))}
          </ul>
        ) : data.transactions.length ? (
          <EmptyState icon="search" title="No matches">
            Try a different search or clear the filters.
          </EmptyState>
        ) : (
          <EmptyState
            icon="money"
            title="No transactions yet"
            action={
              <div className="btn-row center">
                <button className="btn btn-primary" onClick={() => setEditing('new')}>
                  Add one
                </button>
                <a className="btn" href="#/scan">
                  Scan a receipt
                </a>
                <a className="btn" href="#/talk">
                  Say it
                </a>
              </div>
            }
          >
            Record a paycheck, a $20 gift or a lunch bought with cash.
          </EmptyState>
        )}
      </section>

      <Modal open={editing !== null} title={editing === 'new' ? 'Add transaction' : 'Edit transaction'} onClose={close}>
        {editing !== null && (
          <TransactionForm
            key={editing === 'new' ? 'new' : editing.id}
            initial={draftFrom(editing === 'new' ? undefined : editing)}
            existing={editing === 'new' ? undefined : editing}
            onCancel={close}
            onSaved={(t) => {
              toast(editing === 'new' ? `Saved ${t.type === 'income' ? 'income' : 'expense'} of ${money(t.amount)}.` : 'Changes saved.');
              close();
            }}
          />
        )}
      </Modal>
    </div>
  );
}
