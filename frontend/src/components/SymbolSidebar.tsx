import type { SymbolInfo, SymbolSignal } from '../types'
import SignalBadge from './SignalBadge'

interface Props {
  symbols: SymbolInfo[]
  signals: Map<string, SymbolSignal>
  selected: string
  onSelect: (symbol: string) => void
}

export default function SymbolSidebar({ symbols, signals, selected, onSelect }: Props) {
  return (
    <aside className="sidebar">
      <div className="sidebar-title">WATCHLIST · PSX / KSE-100</div>
      <ul className="symbol-list">
        {symbols.map((s) => {
          const sig = signals.get(s.symbol)
          const isSel = s.symbol === selected
          return (
            <li key={s.symbol}>
              <button
                type="button"
                className={`symbol-row ${isSel ? 'selected' : ''}`}
                onClick={() => onSelect(s.symbol)}
              >
                <span className="symbol-ticker">{s.symbol}</span>
                <span className="symbol-name" title={s.company_name}>{s.company_name}</span>
                {sig ? (
                  <SignalBadge direction={sig.direction} probability={sig.probability_up} />
                ) : (
                  <span className="badge dir-flat">—</span>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </aside>
  )
}
