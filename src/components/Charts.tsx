import { monthLabel } from '../lib/format';
import { useStore } from '../state/store';

/** Grouped bars: income vs spending per month. Values are also listed in a visually hidden table for screen readers. */
export function IncomeSpendChart({ series }: { series: { month: string; income: number; expenses: number }[] }) {
  const { money } = useStore();
  const max = Math.max(1, ...series.flatMap((s) => [s.income, s.expenses]));
  const W = 320;
  const H = 150;
  const pad = 22;
  const slot = (W - 8) / series.length;
  const bw = Math.min(16, slot / 3);
  const empty = series.every((s) => !s.income && !s.expenses);
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H + pad}`} role="img" aria-label="Income and spending over the last six months" preserveAspectRatio="none">
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <line key={f} x1={0} x2={W} y1={H - f * (H - 10)} y2={H - f * (H - 10)} className="gridline" />
        ))}
        <line x1={0} x2={W} y1={H} y2={H} className="axis" />
        {series.map((s, i) => {
          const x = 4 + i * slot + slot / 2;
          const hi = (s.income / max) * (H - 10);
          const he = (s.expenses / max) * (H - 10);
          return (
            <g key={s.month}>
              <rect x={x - bw - 1} y={H - hi} width={bw} height={hi} rx={3} className="bar-income">
                <title>{`${monthLabel(s.month)} income ${money(s.income)}`}</title>
              </rect>
              <rect x={x + 1} y={H - he} width={bw} height={he} rx={3} className="bar-expense">
                <title>{`${monthLabel(s.month)} spending ${money(s.expenses)}`}</title>
              </rect>
              <text x={x} y={H + 15} textAnchor="middle" className="tick">
                {monthLabel(s.month, 'short')}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="legend">
        <span>
          <i className="swatch swatch-income" /> Income
        </span>
        <span>
          <i className="swatch swatch-expense" /> Spending
        </span>
        {empty && <span className="muted">No activity in these months yet</span>}
      </figcaption>
      <table className="sr-only">
        <caption>Income and spending by month</caption>
        <thead>
          <tr>
            <th>Month</th>
            <th>Income</th>
            <th>Spending</th>
          </tr>
        </thead>
        <tbody>
          {series.map((s) => (
            <tr key={s.month}>
              <td>{monthLabel(s.month)}</td>
              <td>{money(s.income)}</td>
              <td>{money(s.expenses)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

export function CategoryBars({ rows, onPick }: { rows: { category: string; amount: number; share: number }[]; onPick?: (c: string) => void }) {
  const { money } = useStore();
  const top = rows[0]?.amount || 1;
  return (
    <ul className="cat-bars">
      {rows.map((r) => (
        <li key={r.category}>
          <button type="button" className="cat-row" onClick={() => onPick?.(r.category)} disabled={!onPick} aria-label={`${r.category}: ${money(r.amount)}, ${Math.round(r.share * 100)} percent. Show transactions`}>
            <span className="cat-name">{r.category}</span>
            <span className="cat-amt">{money(r.amount)}</span>
            <span className="cat-track" aria-hidden="true">
              <span style={{ width: `${Math.max(2, (r.amount / top) * 100)}%` }} />
            </span>
            <span className="cat-pct" aria-hidden="true">
              {Math.round(r.share * 100)}%
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
