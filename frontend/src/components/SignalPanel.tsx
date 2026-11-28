import type { HistoricalSignalItem, SymbolSignal } from '../types'
import SignalBadge, { directionClass } from './SignalBadge'

interface Props {
  signal: SymbolSignal | undefined
  history: HistoricalSignalItem[]
}

function fmtPct(v: number | null): string {
  return v === null ? '—' : `${(v * 100).toFixed(1)}%`
}

export default function SignalPanel({ signal, history }: Props) {
  if (!signal) {
    return <div className="panel-empty">Select a symbol to view its signal.</div>
  }

  const recent = history.slice(0, 12)

  return (
    <div className="signal-panel">
      <div className="panel-head">
        <div>
          <div className="panel-symbol">{signal.symbol}</div>
          <div className="panel-sub">
            signal date {signal.signal_date} · model {signal.model_version}
          </div>
        </div>
        <SignalBadge direction={signal.direction} probability={signal.probability_up} />
      </div>

      <div className="stat-grid">
        <div className="stat highlight">
          <span className="stat-label">P(UP)</span>
          <span className="stat-value">{fmtPct(signal.probability_up)}</span>
        </div>
        <div className="stat highlight">
          <span className="stat-label">Past hit rate</span>
          <span className="stat-value">{fmtPct(signal.past_hit_rate)}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Resolved signals</span>
          <span className="stat-value">{signal.past_signal_count}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Data as of</span>
          <span className="stat-value">{signal.as_of}</span>
        </div>
      </div>

      {signal.history_note && <p className="history-note">{signal.history_note}</p>}

      <div className="history-title">RECENT RESOLVED SIGNALS</div>
      {recent.length === 0 ? (
        <p className="panel-empty">No resolved history yet.</p>
      ) : (
        <ul className="history-list">
          {recent.map((h, i) => (
            <li key={`${h.signal_date}-${i}`} className="history-row">
              <span className="hist-date">{h.signal_date}</span>
              <span className={`hist-status ${directionClass(h.direction)}`}>
                {h.direction.replace(/_/g, ' ')}
              </span>
              <span className="hist-pct">{fmtPct(h.probability_up)}</span>
              <span className={`dot ${h.status}`} title={h.status} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
