import type { Transaction } from '../state/types';
import { formatDate } from '../lib/format';
import { useStore } from '../state/store';
import { Icon } from './Icon';

export function TxRow({ t, onEdit, onDelete }: { t: Transaction; onEdit?: () => void; onDelete?: () => void }) {
  const { money } = useStore();
  const sign = t.type === 'income' ? 1 : -1;
  return (
    <li className="tx-row">
      <div className={`tx-dot tx-${t.type}`} aria-hidden="true">
        {t.merchant.slice(0, 1).toUpperCase() || '?'}
      </div>
      <div className="tx-main">
        <span className="tx-merchant">{t.merchant}</span>
        <span className="tx-meta">
          {formatDate(t.date)} · {t.category}
          {t.method && ` · ${t.method}`}
        </span>
        <span className="tags">
          {t.fund === 'business' && <span className="tag tag-biz">Business</span>}
          {t.via === 'scan' && <span className="tag">Scanned</span>}
          {t.via === 'voice' && <span className="tag">Voice</span>}
          {t.sample && <span className="tag tag-sample">Sample</span>}
        </span>
      </div>
      <span className={`tx-amt amt-${t.type}`}>
        <span className="sr-only">{t.type === 'income' ? 'Income' : 'Expense'} </span>
        {money(sign * t.amount, { sign: true })}
      </span>
      {(onEdit || onDelete) && (
        <div className="row-actions">
          {onEdit && (
            <button type="button" className="icon-btn" onClick={onEdit} aria-label={`Edit ${t.merchant} ${formatDate(t.date)}`}>
              <Icon name="edit" size={18} />
            </button>
          )}
          {onDelete && (
            <button type="button" className="icon-btn danger" onClick={onDelete} aria-label={`Delete ${t.merchant} ${formatDate(t.date)}`}>
              <Icon name="trash" size={18} />
            </button>
          )}
        </div>
      )}
    </li>
  );
}
