import { addMonths, monthKey, monthLabel, today } from '../lib/format';
import { Icon } from './Icon';

export function MonthPicker({ value, onChange }: { value: string; onChange: (m: string) => void }) {
  const current = monthKey(today());
  return (
    <div className="month-picker" role="group" aria-label="Month">
      <button type="button" className="icon-btn" aria-label="Previous month" onClick={() => onChange(addMonths(value, -1))}>
        <Icon name="chevronL" />
      </button>
      <span className="month-label" aria-live="polite">
        {monthLabel(value)}
      </span>
      <button type="button" className="icon-btn" aria-label="Next month" onClick={() => onChange(addMonths(value, 1))} disabled={value >= current}>
        <Icon name="chevronR" />
      </button>
      {value !== current && (
        <button type="button" className="link-btn" onClick={() => onChange(current)}>
          This month
        </button>
      )}
    </div>
  );
}
