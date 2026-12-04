import { useRef, useState } from 'react';
import { useStore } from '../state/store';
import { CURRENCIES, centsToInput, formatMoney, today } from '../lib/format';
import { hasSample } from '../lib/stats';
import { sanitize } from '../lib/storage';
import { Field, Notice, PageHeader, useUI } from '../components/ui';
import { Icon } from '../components/Icon';

export function Settings() {
  const { data, dispatch, resetAll } = useStore();
  const { toast, confirm } = useUI();
  const [opening, setOpening] = useState(centsToInput(data.settings.openingBalance));
  const [openingErr, setOpeningErr] = useState<string | null>(null);
  const [newCat, setNewCat] = useState({ expense: '', income: '' });
  const fileRef = useRef<HTMLInputElement>(null);
  const counts = `${data.transactions.length} transactions, ${data.goals.length} goals, ${data.cards.length} cards, ${data.meetings.length} meetings`;

  const saveOpening = () => {
    const v = opening.trim().replace(/[$,\s]/g, '');
    if (!/^-?\d+(\.\d{1,2})?$/.test(v)) {
      setOpeningErr('Enter a number like 500 or -120.50.');
      return;
    }
    setOpeningErr(null);
    dispatch({ type: 'settings/update', settings: { openingBalance: Math.round(parseFloat(v) * 100) } });
    toast('Opening balance saved.');
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `y2klife-backup-${today()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Backup downloaded.');
  };

  const importData = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text());
      if (!parsed || typeof parsed !== 'object' || !('transactions' in parsed)) throw new Error('not a backup');
      const clean = sanitize(parsed);
      const ok = await confirm({
        title: 'Replace your data with this backup?',
        body: (
          <p>
            The backup has {clean.transactions.length} transactions, {clean.goals.length} goals, {clean.cards.length} cards and {clean.meetings.length} meetings. Everything currently on this device will be replaced.
          </p>
        ),
        confirmLabel: 'Restore backup',
        danger: true,
      });
      if (!ok) return;
      dispatch({ type: 'data/replace', data: clean });
      setOpening(centsToInput(clean.settings.openingBalance));
      toast('Backup restored.');
    } catch {
      toast("That file isn't a Y2K LIFE backup, so nothing was changed.", 'error');
    }
  };

  const addCategory = (kind: 'expense' | 'income') => {
    const name = newCat[kind].trim();
    const key = kind === 'expense' ? 'expenseCategories' : 'incomeCategories';
    if (!name) return;
    if (data.settings[key].some((c) => c.toLowerCase() === name.toLowerCase())) {
      toast(`“${name}” already exists.`, 'error');
      return;
    }
    dispatch({ type: 'settings/update', settings: { [key]: [...data.settings[key], name.slice(0, 40)] } });
    setNewCat({ ...newCat, [kind]: '' });
    toast(`Added “${name}”.`);
  };

  const removeCategory = async (kind: 'expense' | 'income', name: string) => {
    const key = kind === 'expense' ? 'expenseCategories' : 'incomeCategories';
    if (data.settings[key].length <= 1) return;
    const used = data.transactions.filter((t) => t.category === name).length;
    const ok = await confirm({
      title: `Remove “${name}”?`,
      body: <p>{used ? `${used} existing transaction(s) keep this label; you just won't see it as an option for new entries.` : 'No transactions use it.'}</p>,
      confirmLabel: 'Remove',
    });
    if (ok) dispatch({ type: 'settings/update', settings: { [key]: data.settings[key].filter((c) => c !== name) } });
  };

  return (
    <div className="page">
      <PageHeader title="Settings" subtitle="Currency, categories, backups and your data." />

      <section className="card">
        <h2>Money</h2>
        <div className="grid-2">
          <Field label="Currency" hint={`Example: ${formatMoney(123456, data.settings.currency)}. Changing this relabels amounts; it doesn't convert them.`}>
            {(p) => (
              <select {...p} value={data.settings.currency} onChange={(e) => {
                dispatch({ type: 'settings/update', settings: { currency: e.target.value } });
                toast(`Currency set to ${e.target.value}.`);
              }}>
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Opening balance" error={openingErr} hint="What you had before you started tracking. It's added to your balance.">
            {(p) => (
              <div className="inline-input">
                <input {...p} inputMode="decimal" value={opening} onChange={(e) => setOpening(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && saveOpening()} />
                <button type="button" className="btn" onClick={saveOpening}>Save</button>
              </div>
            )}
          </Field>
        </div>
      </section>

      <section className="card">
        <h2>Categories</h2>
        <div className="grid-2">
          {(['expense', 'income'] as const).map((kind) => {
            const list = kind === 'expense' ? data.settings.expenseCategories : data.settings.incomeCategories;
            return (
              <div key={kind}>
                <h3>{kind === 'expense' ? 'Spending' : 'Income'}</h3>
                <ul className="chips">
                  {list.map((c) => (
                    <li key={c} className="chip chip-static">
                      {c}
                      {list.length > 1 && (
                        <button type="button" aria-label={`Remove category ${c}`} onClick={() => removeCategory(kind, c)}>
                          <Icon name="close" size={14} />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
                <div className="inline-input">
                  <label className="sr-only" htmlFor={`cat-${kind}`}>New {kind} category</label>
                  <input
                    id={`cat-${kind}`}
                    placeholder="New category"
                    value={newCat[kind]}
                    onChange={(e) => setNewCat({ ...newCat, [kind]: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCategory(kind);
                      }
                    }}
                  />
                  <button type="button" className="btn" onClick={() => addCategory(kind)} disabled={!newCat[kind].trim()}>Add</button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="card">
        <h2>Sample data</h2>
        <p className="muted">Sample records are marked “Sample” and can be removed without touching your own entries.</p>
        <div className="btn-row">
          {hasSample(data) ? (
            <button className="btn" onClick={() => { dispatch({ type: 'sample/remove' }); toast('Sample data removed.'); }}>Remove sample data</button>
          ) : (
            <button className="btn" onClick={() => { dispatch({ type: 'sample/load' }); toast('Sample data loaded.', 'info'); }}>Load sample data</button>
          )}
        </div>
      </section>

      <section className="card">
        <h2>Backup</h2>
        <p className="muted">Your data lives only in this browser on this device ({counts}). Clearing browser data deletes it, so download a backup now and then.</p>
        <div className="btn-row">
          <button className="btn" onClick={exportData}><Icon name="down" size={18} /> Download backup</button>
          <button className="btn" onClick={() => fileRef.current?.click()}><Icon name="upload" size={18} /> Restore from backup</button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) importData(f);
            }}
          />
        </div>
      </section>

      <section className="card danger-zone">
        <h2>Start fresh</h2>
        <p className="muted">Deletes every transaction, goal, card, meeting and setting stored by Y2K LIFE in this browser.</p>
        <button
          className="btn btn-danger"
          onClick={async () => {
            const ok = await confirm({
              title: 'Delete all Y2K LIFE data?',
              body: <p>This removes {counts} and resets your settings on this device. It can't be undone. Download a backup first if you might want it later.</p>,
              confirmLabel: 'Delete everything',
              danger: true,
            });
            if (ok) {
              resetAll();
              setOpening('0.00');
              toast('All data deleted. You are starting fresh.');
            }
          }}
        >
          <Icon name="trash" size={18} /> Reset all data
        </button>
      </section>

      <Notice>
        Y2K LIFE is a private, offline-first tracker. It doesn't connect to banks, move money or send your data anywhere. Receipt scanning downloads a text-reading engine the first time; your photos stay on your device.
      </Notice>
    </div>
  );
}
