import type { Metadata } from "next"
import { Inter } from "next/font/google"
import "./globals.css"

const inter = Inter({ subsets: ["latin"] })

export const metadata: Metadata = {
  title: "PSX Signal Lab",
  description: "Delayed daily PSX signals — AI estimate for education, not financial advice.",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className={inter.className}>
        {/* Persistent amber disclaimer banner on every page */}
        <div className="fixed top-0 left-0 right-0 bg-amber-600 text-white text-xs px-4 py-1.5 z-50 font-medium text-center">
          AI ESTIMATE FOR EDUCATION, NOT FINANCIAL ADVICE.
        </div>
        <header className="border-b border-slate-700 bg-slate-950 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-green-500" />
              <span className="text-xs font-bold text-slate-100 tracking-wider uppercase">
                PSX Signal Lab
              </span>
            </div>
            <span className="text-xs text-slate-400 bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
              v2.4.1-quant
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 text-xs text-slate-300">
              <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
              <span>Connected (Delayed Feed)</span>
            </div>
            <button className="text-xs text-slate-400 hover:text-white px-2 py-1 rounded bg-slate-800 border border-slate-700">
              Data Sync
            </button>
          </div>
        </header>
        <main>{children}</main>
        <footer className="mt-8 border-t border-slate-700 bg-slate-950 px-6 py-6">
          <p className="text-xs text-slate-500">
            Pakistan Stock Exchange (PSX) delayed end-of-day quotes via clearing feed.
            data_as_of: 2026-02-28
          </p>
          <p className="text-xs text-amber-400 mt-1 font-medium">
            AI estimate for education, not financial advice.
          </p>
        </footer>
      </body>
    </html>
  )
}
