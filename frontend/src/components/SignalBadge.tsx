import type { Direction } from '../types'

const LABELS: Record<Direction, string> = {
  likely_up: 'LIKELY UP',
  likely_down: 'LIKELY DOWN',
  no_clear_direction: 'NO CLEAR DIR',
}

export function directionClass(d: Direction): string {
  if (d === 'likely_up') return 'dir-up'
  if (d === 'likely_down') return 'dir-down'
  return 'dir-flat'
}

export default function SignalBadge({ direction, probability }: { direction: Direction; probability?: number }) {
  return (
    <span className={`badge ${directionClass(direction)}`}>
      {LABELS[direction]}
      {probability !== undefined && (
        <span className="badge-prob">{Math.round(probability * 100)}%</span>
      )}
    </span>
  )
}
