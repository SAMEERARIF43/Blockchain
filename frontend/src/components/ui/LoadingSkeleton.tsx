export default function LoadingSkeleton() {
  return (
    <div className="skeleton-grid" role="status" aria-label="Loading PSX Signal Lab">
      <div className="skeleton-block skeleton-tall" />
      <div className="skeleton-stack">
        <div className="skeleton-block" />
        <div className="skeleton-block skeleton-tall" />
        <div className="skeleton-block" />
      </div>
    </div>
  )
}
