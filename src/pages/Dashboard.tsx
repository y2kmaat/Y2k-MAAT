import { useMemo, useState } from 'react';
import { useStore } from '../state/store';
import { addDays, addMonths, monthKey, monthLabel, today } from '../lib/format';
import { balanceAt, cashOnHand, categoryBreakdown, contributionsInMonth, hasSample, monthlySeries, savingsSummary, totalsFor } from '../lib/stats';
import { estimateGoal } from '../lib/savings';
import { navigate } from '../hooks/useHashRoute';
import { MonthPicker } from '../components/MonthPicker';
import { IncomeSpendChart, CategoryBars } from '../components/Charts';
import { TxRow } from '../components/TxRow';
import { Icon } from '../components/Icon';
import { EmptyState, Progress, useUI } from '../components/ui';

export function Dashboard() {
  const { data, money, dispatch } = useStore();
  const { toast } = useUI();
  const [month, setMonth] = useState(monthKey(today()));
  const now = today();
  const isCurrent = month === monthKey(now);
  const monthEnd = addDays(addMonths(month, 1) + '-01', -1);
  const asOf = isCurrent ? now : monthEnd;

  const t = useMemo(() => totalsFor(data.transactions, month), [data.transactions, month]);
  const biz = useMemo(() => totalsFor(data.transactions, month, 'business'), [data.transactions, month]);
  const balance = balanceAt(data, asOf);
  const cash = cashOnHand(data.transactions.filter((x) => x.date <= asOf));
  const cats = useMemo(() => categoryBreakdown(data.transactions, month), [data.transactions, month]);
  const series = useMemo(() => monthlySeries(data.transactions, month), [data.transactions, month]);
  const savings = savingsSummary(data);
  const savedThisMonth = contributionsInMonth(data, month);
  const recent = useMemo(
    () => [...data.transactions].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 6),
    [data.transactions],
  );
  const nothing = !data.transactions.length && !data.goals.length && !data.cards.length && !data.meetings.length;
  const openActions = data.meetings.reduce((n, m) => n + m.actionItems.filter((a) => !a.done).length, 0);

  return (
    <div className="page">
      <div className="page-head dash-head">
        <div>
          <h1>Dashboard</h1>
          <p className="sub">{isCurrent ? 'This month at a glance' : `Looking back at ${monthLabel(month)}`}</p>
        </div>
        <MonthPicker value={month} onChange={setMonth} />
      </div>

      {nothing && (
        <section className="card welcome">
          <img src="./logo.webp" alt="Y2K LIFE pendant logo" width={88} height={88} />
          <div>
            <h2>Welcome to Y2K LIFE</h2>
            <p>Track what comes in and goes out, scan receipts, talk to add entries, and plan for your kids. Everything is saved only in this browser.</p>
            <div className="btn-row">
              <button className="btn btn-primary" onClick={() => navigate('/transactions', { new: '1' })}>
                <Icon name="plus" size={18} /> Add first entry
              </button>
              <button
                className="btn"
                onClick={() => {
                  dispatch({ type: 'sample/load' });
                  toast('Sample data loaded. Remove it any time in Settings.', 'info');
                }}
              >
                Try with sample data
              </button>
            </div>
          </div>
        </section>
      )}

      {hasSample(data) && (
        <div className="notice notice-info">
          <Icon name="info" size={18} />
          <div>
            You're seeing sample records (marked “Sample”).{' '}
            <button
              className="link-btn"
              onClick={() => {
                dispatch({ type: 'sample/remove' });
                toast('Sample data removed. Your own records were kept.');
              }}
            >
              Remove sample data
            </button>
          </div>
        </div>
      )}

      <section className="stats" aria-label="Summary">
        <div className="stat stat-hero">
          <span className="stat-label">Balance {isCurrent ? 'today' : `at end of ${monthLabel(month, 'short')}`}</span>
          <span className={`stat-value${balance < 0 ? ' neg' : ''}`}>{money(balance)}</span>
          <span className="stat-foot">
            Opening balance {money(data.settings.openingBalance)} + all income − all spending
          </span>
        </div>
        <div className="stat">
          <span className="stat-label">Income</span>
          <span className="stat-value amt-income">{money(t.income)}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Spending</span>
          <span className="stat-value amt-expense">{money(t.expenses)}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Left over</span>
          <span className={`stat-value${t.net < 0 ? ' neg' : ''}`}>{money(t.net, { sign: true })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Cash on hand</span>
          <span className={`stat-value${cash < 0 ? ' neg' : ''}`}>{money(cash)}</span>
          <span className="stat-foot">Entries paid with “Cash”</span>
        </div>
        <div className="stat">
          <span className="stat-label">Business net</span>
          <span className={`stat-value${biz.net < 0 ? ' neg' : ''}`}>{money(biz.net, { sign: true })}</span>
          <span className="stat-foot">Personal {money(t.net - biz.net, { sign: true })}</span>
        </div>
      </section>

      <div className="quick">
        <a className="quick-btn" href="#/transactions?new=1">
          <Icon name="plus" /> Add
        </a>
        <a className="quick-btn" href="#/scan">
          <Icon name="camera" /> Scan
        </a>
        <a className="quick-btn" href="#/talk">
          <Icon name="mic" /> Talk
        </a>
      </div>

      <div className="dash-grid">
        <section className="card">
          <h2>Income vs spending</h2>
          <IncomeSpendChart series={series} />
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Where it went</h2>
            <span className="muted">{monthLabel(month)}</span>
          </div>
          {cats.rows.length ? (
            <CategoryBars rows={cats.rows} onPick={(c) => navigate('/transactions', { month, category: c })} />
          ) : (
            <EmptyState icon="money" title="No spending this month">
              Expenses you add will be grouped by category here.
            </EmptyState>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Kids' future</h2>
            <a href="#/savings" className="link-btn">
              Open
            </a>
          </div>
          {data.goals.length ? (
            <>
              <p className="big-line">
                {money(savings.saved)} <span className="muted">of {money(savings.target)}</span>
              </p>
              <Progress value={savings.progress} label="All savings goals progress" />
              <p className="muted small">Added this month: {money(savedThisMonth)}</p>
              <ul className="mini-goals">
                {data.goals.slice(0, 3).map((g) => {
                  const e = estimateGoal(g, now);
                  return (
                    <li key={g.id}>
                      <span>
                        {g.goalName}
                        {g.childName && <span className="muted"> · {g.childName}</span>}
                      </span>
                      <span>{Math.round(e.progress * 100)}%</span>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <EmptyState icon="piggy" title="No savings goals yet" action={<a className="btn btn-small" href="#/savings?new=1">Create a goal</a>}>
              Plan for college, a first car or anything else.
            </EmptyState>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Recent activity</h2>
            <a href="#/transactions" className="link-btn">
              See all
            </a>
          </div>
          {recent.length ? (
            <ul className="tx-list">
              {recent.map((x) => (
                <TxRow key={x.id} t={x} />
              ))}
            </ul>
          ) : (
            <EmptyState icon="money" title="Nothing recorded yet" action={<a className="btn btn-small btn-primary" href="#/transactions?new=1">Add a transaction</a>}>
              Add income or spending by hand, scan a receipt, or just say it.
            </EmptyState>
          )}
          {openActions > 0 && (
            <a className="notice notice-info as-link" href="#/meetings">
              <Icon name="notes" size={18} />
              <div>
                {openActions} open meeting action item{openActions === 1 ? '' : 's'}
              </div>
            </a>
          )}
        </section>
      </div>
    </div>
  );
}
