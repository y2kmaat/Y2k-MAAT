import { useState, type FormEvent } from 'react';
import type { ActionItem, Meeting } from '../state/types';
import { uid } from '../lib/format';
import { useStore } from '../state/store';
import { Field } from './ui';
import { MicButton } from './MicButton';
import { Icon } from './Icon';

export interface MeetingDraft {
  title: string;
  dateTime: string;
  attendees: string;
  notes: string;
  actionItems: ActionItem[];
}

function nowLocal(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export function meetingDraft(m?: Partial<Meeting>): MeetingDraft {
  return {
    title: m?.title ?? '',
    dateTime: m?.dateTime ?? nowLocal(),
    attendees: (m?.attendees ?? []).join(', '),
    notes: m?.notes ?? '',
    actionItems: m?.actionItems ?? [],
  };
}

export function MeetingForm({ initial, existing, onSaved, onCancel, submitLabel }: { initial: MeetingDraft; existing?: Meeting; onSaved: (m: Meeting) => void; onCancel?: () => void; submitLabel?: string }) {
  const { dispatch } = useStore();
  const [d, setD] = useState(initial);
  const [newItem, setNewItem] = useState('');
  const [errors, setErrors] = useState<{ title?: string; dateTime?: string }>({});

  const validate = (x: MeetingDraft) => {
    const e: typeof errors = {};
    if (!x.title.trim()) e.title = 'Give the meeting a title.';
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(x.dateTime) || Number.isNaN(new Date(x.dateTime).getTime())) e.dateTime = 'Pick a valid date and time.';
    return e;
  };

  const addItem = () => {
    const text = newItem.trim();
    if (!text) return;
    setD((x) => ({ ...x, actionItems: [...x.actionItems, { id: uid(), text, done: false }] }));
    setNewItem('');
  };

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    const e = validate(d);
    setErrors(e);
    if (Object.keys(e).length) {
      (ev.currentTarget as HTMLFormElement).querySelector<HTMLElement>(`[name="${e.title ? 'title' : 'dateTime'}"]`)?.focus();
      return;
    }
    const pending = newItem.trim();
    const items = pending ? [...d.actionItems, { id: uid(), text: pending, done: false }] : d.actionItems;
    const m: Meeting = {
      id: existing?.id ?? uid(),
      title: d.title.trim(),
      dateTime: d.dateTime,
      attendees: d.attendees.split(/[,;\n]/).map((a) => a.trim()).filter(Boolean),
      notes: d.notes.trim(),
      actionItems: items.filter((a) => a.text.trim()),
      sample: existing?.sample,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    dispatch({ type: 'meeting/upsert', meeting: m });
    onSaved(m);
  };

  return (
    <form className="form" onSubmit={submit} noValidate>
      <Field label="Title" error={errors.title}>
        {(p) => <input {...p} name="title" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} placeholder="e.g. Supplier check-in" required />}
      </Field>
      <Field label="Date and time" error={errors.dateTime}>
        {(p) => <input {...p} name="dateTime" type="datetime-local" value={d.dateTime} onChange={(e) => setD({ ...d, dateTime: e.target.value })} required />}
      </Field>
      <Field label="Attendees" hint="Separate names with commas.">
        {(p) => <input {...p} name="attendees" value={d.attendees} onChange={(e) => setD({ ...d, attendees: e.target.value })} placeholder="e.g. Jordan, Priya" />}
      </Field>
      <Field label="Notes">
        {(p) => (
          <div className="with-mic">
            <textarea {...p} name="notes" rows={5} value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} />
            <MicButton compact label="Dictate notes" onText={(t) => setD((x) => ({ ...x, notes: (x.notes ? x.notes.trimEnd() + ' ' : '') + t }))} />
          </div>
        )}
      </Field>

      <fieldset className="action-items">
        <legend>Action items</legend>
        {d.actionItems.length > 0 && (
          <ul>
            {d.actionItems.map((a, i) => (
              <li key={a.id}>
                <input
                  type="checkbox"
                  checked={a.done}
                  aria-label={`Done: ${a.text || `item ${i + 1}`}`}
                  onChange={() => setD((x) => ({ ...x, actionItems: x.actionItems.map((y) => (y.id === a.id ? { ...y, done: !y.done } : y)) }))}
                />
                <input
                  aria-label={`Action item ${i + 1}`}
                  value={a.text}
                  onChange={(e) => setD((x) => ({ ...x, actionItems: x.actionItems.map((y) => (y.id === a.id ? { ...y, text: e.target.value } : y)) }))}
                />
                <button type="button" className="icon-btn danger" aria-label={`Remove action item ${i + 1}`} onClick={() => setD((x) => ({ ...x, actionItems: x.actionItems.filter((y) => y.id !== a.id) }))}>
                  <Icon name="trash" size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="add-item">
          <label htmlFor="new-action" className="sr-only">
            New action item
          </label>
          <input
            id="new-action"
            value={newItem}
            placeholder="Add an action item"
            onChange={(e) => setNewItem(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addItem();
              }
            }}
          />
          <button type="button" className="btn btn-small" onClick={addItem} disabled={!newItem.trim()}>
            Add
          </button>
        </div>
      </fieldset>

      <div className="form-actions">
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn-primary">
          {submitLabel ?? (existing ? 'Save changes' : 'Save meeting')}
        </button>
      </div>
    </form>
  );
}
