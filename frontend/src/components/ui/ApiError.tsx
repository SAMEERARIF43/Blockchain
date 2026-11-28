"use client"

export default function ApiError({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  return (
    <section className="card inline-error" role="alert">
      <h2>Unable to load listed symbols</h2>
      <p>{message}</p>
      <button type="button" className="button-secondary" onClick={onRetry}>Retry</button>
    </section>
  )
}
