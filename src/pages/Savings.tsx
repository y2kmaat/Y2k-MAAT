import { useEffect, useState, type FormEvent } from 'react';
import type { SavingsGoal } from '../state/types';
import { useStore } from '../state/store';
import { addDays, centsToInput, formatDate, isISODate, parseAmount, today, uid } from '../lib/format';
import { estimateGoal } from '../lib/savings';
import { Icon } from '../components/Icon';
import { EmptyState, Field, Modal, Notice, PageHeader, Progress, useUI } from '../components/ui';

export function Savings({ query }: { query: URLSearchParams }) {
  const { data, dispatch, money } = useStore();
  const { toast, confirm } = useUI();
  const [editing, setEditing] = useState<SavingsGoal | 'new' | null>(query.get('new') ? 'new' : null);
  const [contributeTo, setContributeTo] = useState<SavingsGoal | null>(null);
  const now = today();

  useEffect(() => {
    if (query.get('new')) setEditing('new');
  }, [query]);

  const remove = async (g: SavingsGoal) => {
    if (await confirm({ title: `Delete “${g.goalName}”?`, body: <p>The goal and its {g.contributions.length} recorded contribution(s) will be removed. This can't be undone.</p>, confirmLabel: 'Delete goal', danger: true })) {
      dispatch({ type: 'goal/delete', id: g.id });
      toast('Goal deleted.');
    }
  };

  return (
    <div className="page">
      <PageHeader
        title="Planning for kids' future"
        subtitle="Set a goal for each child and record what you put aside."
        actions={
          <button className="btn btn-primary" onClick={() => setEditing('new')}>
            <Icon name="plus" size={18} /> New goal
          </button>
        }
      />
      <Notice>
        Monthly amounts are <strong>estimates</strong> based on the numbers you enter, not financial advice. This app does not hold or move money; record contributions you make elsewhere.
      </Notice>

      {data.goals.length === 0 ? (
        <section className="card">
          <EmptyState icon="piggy" title="No goals yet" action={<button className="btn btn-primary" onClick={() => setEditing('new')}>Create a goal</button>}>
            For example: “College fund for Maya, $40,000 by August 2038.”
          </EmptyState>
        </section>
      ) : (
        <div className="goal-grid">
          {data.goals.map((g) => {
            const e = estimateGoal(g, now);
            return (
              <article key={g.id} className="card goal">
                <div className="card-head">
                  <div>
                    <h2>{g.goalName}</h2>
                    <p className="muted small">
                      {g.childName ? `For ${g.childName} · ` : ''}by {formatDate(g.targetDate)}
                      {g.sample && <span className="tag tag-sample">Sample</span>}
                    </p>
                  </div>
                  <div className="row-actions">
                    <button className="icon-btn" aria-label={`Edit ${g.goalName}`} onClick={() => setEditing(g)}>
                      <Icon name="edit" size={18} />
                    </button>
                    <button className="icon-btn danger" aria-label={`Delete ${g.goalName}`} onClick={() => remove(g)}>
                      <Icon name="trash" size={18} />
                    </button>
                  </div>
                </div>
                <p className="big-line">
                  {money(e.saved)} <span className="muted">of {money(g.targetAmount)}</span>
                </p>
                <Progress value={e.progress} label={`${g.goalName} progress`} />
                <p className="small muted">{Math.round(e.progress * 100)}% saved · {money(e.remaining)} to go</p>

                <div className="estimate">
                  {e.status === 'met' && <p className="amt-income"><strong>Goal reached.</strong> Nice work.</p>}
                  {e.status === 'past-due' && <p>The target date has passed with {money(e.remaining)} to go. Edit the goal to set a new date.</p>}
                  {e.status === 'on-track-needed' && (
                    <p>
                      <span className="muted small">Estimated monthly amount needed</span>
                      <br />
                      <strong className="est-amt">{money(e.monthly ?? 0)}</strong> <span className="muted">/ month for {e.monthsLeft} month{e.monthsLeft === 1 ? '' : 's'}</span>
                      <br />
                      <span className="small muted">{g.assumedAnnualReturn > 0 ? `Assumes ${g.assumedAnnualReturn}% yearly growth, which is not guaranteed.` : 'Assumes no growth or interest.'}</span>
                    </p>
                  )}
                </div>

                <button className="btn btn-primary btn-block" onClick={() => setContributeTo(g)}>
                  <Icon name="plus" size={18} /> Record contribution
                </button>

                {g.contributions.length > 0 && (
                  <details className="contribs">
                    <summary>Contributions ({g.contributions.length})</summary>
                    <ul>
                      {[...g.contributions].sort((a, b) => b.date.localeCompare(a.date)).map((c) => (
                        <li key={c.id}>
                          <span>
                            {formatDate(c.date)}
                            {c.note && <span className="muted"> · {c.note}</span>}
                          </span>
                          <span>{money(c.amount)}</span>
                          <button
                            className="icon-btn danger"
                            aria-label={`Delete contribution of ${money(c.amount)} on ${formatDate(c.date)}`}
                            onClick={async () => {
                              if (await confirm({ title: 'Delete this contribution?', body: <p>{money(c.amount)} on {formatDate(c.date)}.</p>, confirmLabel: 'Delete', danger: true })) {
                                dispatch({ type: 'goal/uncontribute', goalId: g.id, contributionId: c.id });
                                toast('Contribution deleted.');
                              }
                            }}
                          >
                            <Icon name="trash" size={16} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </article>
            );
          })}
        </div>
      )}

      <Modal open={editing !== null} title={editing === 'new' ? 'New savings goal' : 'Edit goal'} onClose={() => setEditing(null)}>
        {editing !== null && (
          <GoalForm
            existing={editing === 'new' ? undefined : editing}
            onDone={(g) => {
              dispatch({ type: 'goal/upsert', goal: g });
              toast(editing === 'new' ? 'Goal created.' : 'Goal updated.');
              setEditing(null);
            }}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>

      <Modal open={!!contributeTo} title={`Add to ${contributeTo?.goalName ?? ''}`} onClose={() => setContributeTo(null)} size="sm">
        {contributeTo && (
          <ContributionForm
            onCancel={() => setContributeTo(null)}
            onDone={(amount, date, note) => {
              dispatch({ type: 'goal/contribute', goalId: contributeTo.id, contribution: { id: uid(), amount, date, note } });
              toast(`Recorded ${money(amount)} for ${contributeTo.goalName}.`);
              setContributeTo(null);
            }}
          />
        )}
      </Modal>
    </div>
  );
}

function GoalForm({ existing, onDone, onCancel }: { existing?: SavingsGoal; onDone: (g: SavingsGoal) => void; onCancel: () => void }) {
  const [f, setF] = useState({
    childName: existing?.childName ?? '',
    goalName: existing?.goalName ?? '',
    target: existing ? centsToInput(existing.targetAmount) : '',
    targetDate: existing?.targetDate ?? '',
    start: existing ? centsToInput(existing.startingBalance) : '0',
    rate: existing ? String(existing.assumedAnnualReturn) : '0',
  });
  const [err, setErr] = useState<Record<string, string>>({});
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    const e: Record<string, string> = {};
    if (!f.goalName.trim()) e.goalName = 'Name the goal, e.g. “College fund”.';
    const target = parseAmount(f.target);
    if (target === null) e.target = 'Enter a target amount greater than zero.';
    if (!isISODate(f.targetDate)) e.targetDate = 'Pick a target date.';
    else if (!existing && f.targetDate <= today()) e.targetDate = 'Pick a date in the future.';
    else if (f.targetDate > '2100-12-31') e.targetDate = 'Pick a date before 2101.';
    const start = f.start.trim() === '' || Number(f.start) === 0 ? 0 : parseAmount(f.start);
    if (start === null) e.start = 'Enter 0 or a positive amount.';
    const rate = Number(f.rate);
    if (!Number.isFinite(rate) || rate < 0 || rate > 20) e.rate = 'Enter a percentage from 0 to 20.';
    setErr(e);
    if (Object.keys(e).length) return;
    onDone({
      id: existing?.id ?? uid(),
      childName: f.childName.trim(),
      goalName: f.goalName.trim(),
      targetAmount: target!,
      targetDate: f.targetDate,
      startingBalance: start!,
      assumedAnnualReturn: rate,
      contributions: existing?.contributions ?? [],
      sample: existing?.sample,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    });
  };

  return (
    <form className="form" onSubmit={submit} noValidate>
      <div className="grid-2">
        <Field label="Child's name (optional)">{(p) => <input {...p} value={f.childName} onChange={set('childName')} />}</Field>
        <Field label="Goal name" error={err.goalName}>{(p) => <input {...p} value={f.goalName} onChange={set('goalName')} placeholder="College fund" />}</Field>
      </div>
      <div className="grid-2">
        <Field label="Target amount" error={err.target}>{(p) => <input {...p} inputMode="decimal" value={f.target} onChange={set('target')} placeholder="40000" />}</Field>
        <Field label="Target date" error={err.targetDate}>{(p) => <input {...p} type="date" min={addDays(today(), 1)} value={f.targetDate} onChange={set('targetDate')} />}</Field>
      </div>
      <div className="grid-2">
        <Field label="Already saved (starting balance)" error={err.start}>{(p) => <input {...p} inputMode="decimal" value={f.start} onChange={set('start')} />}</Field>
        <Field label="Assumed yearly growth %" error={err.rate} hint="Leave at 0 for a plain savings plan. Growth is never guaranteed.">
          {(p) => <input {...p} inputMode="decimal" value={f.rate} onChange={set('rate')} />}
        </Field>
      </div>
      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary">{existing ? 'Save changes' : 'Create goal'}</button>
      </div>
    </form>
  );
}

function ContributionForm({ onDone, onCancel }: { onDone: (amount: number, date: string, note: string) => void; onCancel: () => void }) {
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today());
  const [note, setNote] = useState('');
  const [err, setErr] = useState<Record<string, string>>({});
  return (
    <form
      className="form"
      noValidate
      onSubmit={(ev) => {
        ev.preventDefault();
        const e: Record<string, string> = {};
        const c = parseAmount(amount);
        if (c === null) e.amount = 'Enter an amount greater than zero.';
        if (!isISODate(date)) e.date = 'Pick a valid date.';
        else if (date > today()) e.date = "Contributions can't be in the future.";
        setErr(e);
        if (!Object.keys(e).length) onDone(c!, date, note.trim());
      }}
    >
      <div className="grid-2">
        <Field label="Amount" error={err.amount}>{(p) => <input {...p} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />}</Field>
        <Field label="Date" error={err.date}>{(p) => <input {...p} type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
      </div>
      <Field label="Note (optional)">{(p) => <input {...p} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Birthday money" />}</Field>
      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary">Record</button>
      </div>
    </form>
  );
}
