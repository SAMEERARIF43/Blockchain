/* ApiError — clear error message with a Retry button when backend is down.
   Dev B owns this.
*/

"use client"

export default function ApiError({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  return (
    <section className="rounded-xl border border-red-500/20 bg-red-900/10 p-6">
      <h3 className="text-sm font-bold text-red-400 mb-2">Unable to load stocks</h3>
      <p className="text-sm text-red-200 mb-4">{message}</p>
      <button
        onClick={onRetry}
        className="px-4 py-2 bg-red-600 text-white rounded-md text-sm hover:bg-red-500 focus:outline-none focus:ring-2 focus:ring-red-500"
      >
        Retry
      </button>
    </section>
  )
}
