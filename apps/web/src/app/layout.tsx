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
        {/* Persistent disclaimer visible on every page */}
        <div className="fixed top-0 left-0 right-0 bg-amber-500 text-amber-900 text-xs px-4 py-1 z-50">
          AI estimate for education, not financial advice.
        </div>
        <header className="border-b border-gray-200 bg-white px-6 py-4">
          <h1 className="text-xl font-bold text-gray-900">PSX Signal Lab</h1>
          <p className="text-sm text-gray-600 mt-1">Delayed daily PSX data</p>
        </header>
        <main>{children}</main>
        <footer className="mt-12 border-t border-gray-200 bg-gray-50 px-6 py-6">
          <p className="text-xs text-gray-500">
            Data source: Demo fixture data &nbsp;|&nbsp; Model version: placeholder &
            nbsp;|&nbsp; {new Date().toISOString().slice(0, 10)}
          </p>
          <p className="text-xs text-amber-800 mt-2 font-medium">
            AI estimate for education, not financial advice.
          </p>
        </footer>
      </body>
    </html>
  )
}
