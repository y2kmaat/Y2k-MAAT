import { useEffect, useState } from 'react';
import { useStore } from '../state/store';
import { parseMeetingText, parseTransactionText, type ParsedTransaction } from '../lib/parseSpeech';
import { centsToInput, today, uid } from '../lib/format';
import { TransactionForm } from '../components/TransactionForm';
import { MeetingForm, meetingDraft } from '../components/MeetingForm';
import { MicButton } from '../components/MicButton';
import { Notice, PageHeader, useUI } from '../components/ui';

type Mode = 'transaction' | 'meeting';

const EXAMPLES: Record<Mode, string[]> = {
  transaction: [
    'Spent 24 dollars on lunch today',
    'Got $20 from Marcus, add it to business cash',
    'Paid 65.40 at Shell for gas with my card yesterday',
    'Received 1,250 paycheck from work on Friday',
  ],
  meeting: ['Meeting with Dana and Lee about the spring order. Prices hold until June. Need to send the updated quote and schedule delivery for next week.'],
};

export function Talk({ query }: { query: URLSearchParams }) {
  const { data, money } = useStore();
  const { toast } = useUI();
  const [mode, setMode] = useState<Mode>(query.get('mode') === 'meeting' ? 'meeting' : 'transaction');
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState<{ mode: Mode; key: string; tx?: ParsedTransaction; meeting?: ReturnType<typeof parseMeetingText> } | null>(null);

  useEffect(() => {
    if (query.get('mode') === 'meeting') setMode('meeting');
  }, [query]);

  const understand = (input = text) => {
    const t = input.trim();
    if (!t) return;
    if (mode === 'transaction') setParsed({ mode, key: uid(), tx: parseTransactionText(t, today(), { expense: data.settings.expenseCategories, income: data.settings.incomeCategories }) });
    else setParsed({ mode, key: uid(), meeting: parseMeetingText(t) });
  };

  const done = () => {
    setParsed(null);
    setText('');
  };

  return (
    <div className="page">
      <PageHeader title="Talk to Y2K LIFE" subtitle="Say or type what happened in plain words. You'll check the details before anything is saved." />

      <div className="seg seg-wide" role="tablist" aria-label="What are you adding?">
        {(['transaction', 'meeting'] as const).map((m) => (
          <button
            key={m}
            role="tab"
            type="button"
            aria-selected={mode === m}
            className={`seg-opt${mode === m ? ' is-on' : ''}`}
            onClick={() => {
              setMode(m);
              setParsed(null);
            }}
          >
            {m === 'transaction' ? 'Money in / out' : 'Meeting notes'}
          </button>
        ))}
      </div>

      <section className="card talk-box">
        <MicButton label={mode === 'transaction' ? 'Tap and speak' : 'Tap and dictate'} onText={(t) => setText((x) => (x ? x.trimEnd() + ' ' : '') + t)} />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            understand();
          }}
        >
          <label htmlFor="talk-text" className="label">
            {mode === 'transaction' ? 'What happened?' : 'Meeting notes'}
          </label>
          <textarea
            id="talk-text"
            rows={mode === 'meeting' ? 6 : 3}
            value={text}
            placeholder={EXAMPLES[mode][0]}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey || (mode === 'transaction' && !e.shiftKey))) {
                e.preventDefault();
                understand();
              }
            }}
            aria-describedby="talk-hint"
          />
          <p className="hint" id="talk-hint">
            {mode === 'transaction' ? 'Press Enter to continue (Shift+Enter for a new line).' : 'Press Ctrl+Enter or ⌘+Enter to continue.'}
          </p>
          <div className="btn-row">
            <button type="submit" className="btn btn-primary" disabled={!text.trim()}>
              Continue to review
            </button>
            {text && (
              <button type="button" className="btn" onClick={done}>
                Clear
              </button>
            )}
          </div>
        </form>
        <div className="examples">
          <p className="muted small">Try saying:</p>
          <ul>
            {EXAMPLES[mode].map((ex) => (
              <li key={ex}>
                <button
                  type="button"
                  className="chip"
                  onClick={() => {
                    setText(ex);
                    understand(ex);
                  }}
                >
                  “{ex}”
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {parsed?.mode === 'transaction' && parsed.tx && (
        <section className="card" aria-labelledby="review-title">
          <h2 id="review-title" tabIndex={-1} ref={(el) => el?.focus()}>
            Review before saving
          </h2>
          {parsed.tx.missing.length > 0 ? (
            <Notice kind="warn">
              We couldn't find the {parsed.tx.missing.join(' or ')}. Fill {parsed.tx.missing.length > 1 ? 'them' : 'it'} in below.
            </Notice>
          ) : (
            <Notice kind="safe" icon="check">
              Here's what we understood. Change anything that's wrong.
            </Notice>
          )}
          <TransactionForm
            key={parsed.key}
            via="voice"
            submitLabel="Save"
            initial={{
              type: parsed.tx.type,
              amount: parsed.tx.amount ? centsToInput(parsed.tx.amount) : '',
              date: parsed.tx.date,
              category: parsed.tx.category,
              merchant: parsed.tx.merchant,
              notes: parsed.tx.notes,
              fund: parsed.tx.fund,
              method: parsed.tx.method,
            }}
            onCancel={() => setParsed(null)}
            onSaved={(t) => {
              toast(`Saved ${t.type === 'income' ? 'income' : 'expense'} of ${money(t.amount)}${t.fund === 'business' ? ' to business' : ''}.`);
              done();
            }}
          />
        </section>
      )}

      {parsed?.mode === 'meeting' && parsed.meeting && (
        <section className="card" aria-labelledby="review-meeting">
          <h2 id="review-meeting" tabIndex={-1} ref={(el) => el?.focus()}>
            Review meeting
          </h2>
          <Notice kind="safe" icon="check">
            We split your notes into a title, attendees and action items. Edit anything before saving.
          </Notice>
          <MeetingForm
            key={parsed.key}
            initial={meetingDraft({
              title: parsed.meeting.title,
              dateTime: parsed.meeting.dateTime,
              attendees: parsed.meeting.attendees,
              notes: parsed.meeting.notes,
              actionItems: parsed.meeting.actionItems.map((a) => ({ id: uid(), text: a, done: false })),
            })}
            onCancel={() => setParsed(null)}
            onSaved={() => {
              toast('Meeting saved.');
              done();
            }}
          />
        </section>
      )}
    </div>
  );
}
