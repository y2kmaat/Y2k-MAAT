import { useState, type FormEvent } from 'react';
import type { CardNetwork, SavedCard } from '../state/types';
import { CARD_NETWORKS } from '../state/types';
import { useStore } from '../state/store';
import { uid } from '../lib/format';
import { checkCardText, validateLast4 } from '../lib/cardSafety';
import { Icon } from '../components/Icon';
import { EmptyState, Field, Modal, Notice, PageHeader, useUI } from '../components/ui';

export function Cards() {
  const { data, dispatch } = useStore();
  const { toast, confirm } = useUI();
  const [editing, setEditing] = useState<SavedCard | 'new' | null>(null);

  return (
    <div className="page">
      <PageHeader
        title="Saved cards"
        subtitle="A quick reference so you know which card is which."
        actions={
          <button className="btn btn-primary" onClick={() => setEditing('new')}>
            <Icon name="plus" size={18} /> Add card
          </button>
        }
      />
      <Notice kind="safe" icon="shield">
        <strong>Reference only.</strong> Y2K LIFE stores a nickname, the issuer, the card type and the <strong>last 4 digits</strong>. It never asks for or saves full card numbers, expiry dates, security codes (CVV), PINs or online-banking logins. It can't make payments or connect to your bank.
      </Notice>

      {data.cards.length === 0 ? (
        <section className="card">
          <EmptyState icon="card" title="No cards saved" action={<button className="btn btn-primary" onClick={() => setEditing('new')}>Add a card</button>}>
            Add a nickname like “Business Visa” and its last 4 digits to tell your cards apart when tagging spending.
          </EmptyState>
        </section>
      ) : (
        <ul className="card-grid">
          {data.cards.map((c) => (
            <li key={c.id} className={`pay-card net-${c.network.replace(/\s+/g, '-').toLowerCase()}`}>
              <div className="pay-top">
                <span className="pay-net">{c.network}</span>
                {c.sample && <span className="tag tag-sample">Sample</span>}
              </div>
              <span className="pay-num" aria-label={`Card ending in ${c.last4.split('').join(' ')}`}>
                •••• {c.last4}
              </span>
              <span className="pay-name">{c.nickname}</span>
              <span className="pay-issuer">{c.issuer}</span>
              {c.notes && <span className="pay-notes">{c.notes}</span>}
              <div className="pay-actions">
                <button className="icon-btn on-dark" aria-label={`Edit ${c.nickname}`} onClick={() => setEditing(c)}>
                  <Icon name="edit" size={18} />
                </button>
                <button
                  className="icon-btn on-dark"
                  aria-label={`Delete ${c.nickname}`}
                  onClick={async () => {
                    if (await confirm({ title: `Delete “${c.nickname}”?`, body: <p>This removes the reference from this device.</p>, confirmLabel: 'Delete', danger: true })) {
                      dispatch({ type: 'card/delete', id: c.id });
                      toast('Card removed.');
                    }
                  }}
                >
                  <Icon name="trash" size={18} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal open={editing !== null} title={editing === 'new' ? 'Add card reference' : 'Edit card reference'} onClose={() => setEditing(null)}>
        {editing !== null && (
          <CardForm
            existing={editing === 'new' ? undefined : editing}
            onCancel={() => setEditing(null)}
            onDone={(c) => {
              dispatch({ type: 'card/upsert', card: c });
              toast(editing === 'new' ? 'Card saved.' : 'Card updated.');
              setEditing(null);
            }}
          />
        )}
      </Modal>
    </div>
  );
}

function CardForm({ existing, onDone, onCancel }: { existing?: SavedCard; onDone: (c: SavedCard) => void; onCancel: () => void }) {
  const [f, setF] = useState({
    nickname: existing?.nickname ?? '',
    issuer: existing?.issuer ?? '',
    network: (existing?.network ?? 'Visa') as CardNetwork,
    last4: existing?.last4 ?? '',
    notes: existing?.notes ?? '',
  });
  const [err, setErr] = useState<Record<string, string>>({});

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    const e: Record<string, string> = {};
    if (!f.nickname.trim()) e.nickname = 'Give the card a nickname.';
    const l4 = validateLast4(f.last4);
    if (l4) e.last4 = l4;
    const nick = checkCardText([f.nickname]);
    if (nick) e.nickname = nick;
    const iss = checkCardText([f.issuer]);
    if (iss) e.issuer = iss;
    const notes = checkCardText([f.notes]);
    if (notes) e.notes = notes;
    setErr(e);
    if (Object.keys(e).length) return;
    onDone({
      id: existing?.id ?? uid(),
      nickname: f.nickname.trim(),
      issuer: f.issuer.trim(),
      network: f.network,
      last4: f.last4.trim(),
      notes: f.notes.trim(),
      sample: existing?.sample,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    });
  };

  return (
    <form className="form" onSubmit={submit} noValidate autoComplete="off">
      <Field label="Nickname" error={err.nickname}>
        {(p) => <input {...p} value={f.nickname} onChange={(e) => setF({ ...f, nickname: e.target.value })} placeholder="e.g. Business Visa" autoComplete="off" />}
      </Field>
      <div className="grid-2">
        <Field label="Issuer or bank" error={err.issuer}>
          {(p) => <input {...p} value={f.issuer} onChange={(e) => setF({ ...f, issuer: e.target.value })} placeholder="e.g. Chase" autoComplete="off" />}
        </Field>
        <Field label="Card type">
          {(p) => (
            <select {...p} value={f.network} onChange={(e) => setF({ ...f, network: e.target.value as CardNetwork })}>
              {CARD_NETWORKS.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          )}
        </Field>
      </div>
      <Field label="Last 4 digits" error={err.last4} hint="Only the last four. Never enter the full number.">
        {(p) => (
          <input
            {...p}
            className="last4"
            inputMode="numeric"
            maxLength={4}
            pattern="\d{4}"
            value={f.last4}
            autoComplete="off"
            onChange={(e) => setF({ ...f, last4: e.target.value.replace(/\D/g, '').slice(0, 4) })}
            onPaste={(e) => {
              const digits = e.clipboardData.getData('text').replace(/\D/g, '');
              if (digits.length > 4) {
                e.preventDefault();
                setF({ ...f, last4: digits.slice(-4) });
                setErr({ ...err, last4: 'We kept only the last 4 digits of what you pasted. The full number was not saved.' });
              }
            }}
          />
        )}
      </Field>
      <Field label="Notes (optional)" error={err.notes} hint="e.g. “Use for groceries”. Don't add codes, PINs or passwords.">
        {(p) => <input {...p} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} autoComplete="off" />}
      </Field>
      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary">{existing ? 'Save changes' : 'Save card'}</button>
      </div>
    </form>
  );
}
