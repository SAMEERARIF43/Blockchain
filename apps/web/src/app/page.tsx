"use client"

/* Chunk 1 skeleton home page.
   Only required UI text: product name + exact disclaimer.
   No "guaranteed", "risk-free", "will profit", "sure win", or "buy now".
   Allowed wording: "signal", "likely up/down".
*/
export default function HomePage() {
  return (
    <main className="max-w-2xl mx-auto p-6 space-y-6">
      <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-gray-900">PSX Signal Lab</h1>
        <p className="mt-2 text-sm text-gray-600">
          Delayed daily PSX data. Educational signal estimates only.
        </p>
      </section>

      <section className="rounded-xl border border-amber-100 bg-amber-50 p-6">
        <p className="text-sm text-amber-800 font-medium">
          AI estimate for education, not financial advice.
        </p>
      </section>
    </main>
  )
}
