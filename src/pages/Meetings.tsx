import { useMemo, useState } from 'react';
import type { Meeting } from '../state/types';
import { useStore } from '../state/store';
import { formatDateTime } from '../lib/format';
import { MeetingForm, meetingDraft } from '../components/MeetingForm';
import { Icon } from '../components/Icon';
import { EmptyState, Modal, PageHeader, useUI } from '../components/ui';

export function Meetings() {
  const { data, dispatch } = useStore();
  const { toast, confirm } = useUI();
  const [q, setQ] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [editing, setEditing] = useState<Meeting | 'new' | null>(null);

  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return data.meetings
      .filter((m) => !openOnly || m.actionItems.some((a) => !a.done))
      .filter((m) => !n || [m.title, m.notes, ...m.attendees, ...m.actionItems.map((a) => a.text)].some((s) => s.toLowerCase().includes(n)))
      .sort((a, b) => b.dateTime.localeCompare(a.dateTime));
  }, [data.meetings, q, openOnly]);

  return (
    <div className="page">
      <PageHeader
        title="Business meetings"
        subtitle="Notes, who was there, and what needs doing next."
        actions={
          <div className="btn-row">
            <a className="btn" href="#/talk?mode=meeting">
              <Icon name="mic" size={18} /> Dictate
            </a>
            <button className="btn btn-primary" onClick={() => setEditing('new')}>
              <Icon name="plus" size={18} /> New
            </button>
          </div>
        }
      />

      {data.meetings.length > 0 && (
        <section className="filters card">
          <div className="search">
            <Icon name="search" size={18} />
            <label htmlFor="m-search" className="sr-only">Search meetings</label>
            <input id="m-search" type="search" placeholder="Search titles, notes, people…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <label className="check">
            <input type="checkbox" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} /> Only meetings with open action items
          </label>
        </section>
      )}

      {data.meetings.length === 0 ? (
        <section className="card">
          <EmptyState
            icon="notes"
            title="No meetings yet"
            action={
              <div className="btn-row center">
                <button className="btn btn-primary" onClick={() => setEditing('new')}>Write notes</button>
                <a className="btn" href="#/talk?mode=meeting">Dictate notes</a>
              </div>
            }
          >
            Keep track of client calls, supplier check-ins and what you promised to do.
          </EmptyState>
        </section>
      ) : list.length === 0 ? (
        <section className="card">
          <EmptyState icon="search" title="No matches">Try another search.</EmptyState>
        </section>
      ) : (
        <ul className="meeting-list">
          {list.map((m) => {
            const open = m.actionItems.filter((a) => !a.done).length;
            return (
              <li key={m.id} className="card meeting">
                <div className="card-head">
                  <div>
                    <h2>{m.title}</h2>
                    <p className="muted small">
                      {formatDateTime(m.dateTime)}
                      {m.attendees.length > 0 && ` · with ${m.attendees.join(', ')}`}
                      {m.sample && <span className="tag tag-sample">Sample</span>}
                    </p>
                  </div>
                  <div className="row-actions">
                    <button className="icon-btn" aria-label={`Edit ${m.title}`} onClick={() => setEditing(m)}>
                      <Icon name="edit" size={18} />
                    </button>
                    <button
                      className="icon-btn danger"
                      aria-label={`Delete ${m.title}`}
                      onClick={async () => {
                        if (await confirm({ title: `Delete “${m.title}”?`, body: <p>Its notes and action items will be removed. This can't be undone.</p>, confirmLabel: 'Delete', danger: true })) {
                          dispatch({ type: 'meeting/delete', id: m.id });
                          toast('Meeting deleted.');
                        }
                      }}
                    >
                      <Icon name="trash" size={18} />
                    </button>
                  </div>
                </div>
                {m.notes && <p className="meeting-notes">{m.notes}</p>}
                {m.actionItems.length > 0 && (
                  <div className="action-list">
                    <p className="small muted">{open ? `${open} of ${m.actionItems.length} action items open` : 'All action items done'}</p>
                    <ul>
                      {m.actionItems.map((a) => (
                        <li key={a.id}>
                          <label className={a.done ? 'is-done' : ''}>
                            <input
                              type="checkbox"
                              checked={a.done}
                              onChange={() => dispatch({ type: 'meeting/toggleItem', meetingId: m.id, itemId: a.id })}
                            />
                            {a.text}
                          </label>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Modal open={editing !== null} title={editing === 'new' ? 'New meeting' : 'Edit meeting'} onClose={() => setEditing(null)}>
        {editing !== null && (
          <MeetingForm
            key={editing === 'new' ? 'new' : editing.id}
            initial={meetingDraft(editing === 'new' ? undefined : editing)}
            existing={editing === 'new' ? undefined : editing}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              toast(editing === 'new' ? 'Meeting saved.' : 'Changes saved.');
              setEditing(null);
            }}
          />
        )}
      </Modal>
    </div>
  );
}
