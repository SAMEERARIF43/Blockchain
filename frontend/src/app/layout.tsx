import type { Metadata } from "next"
import Script from "next/script"
import { IBM_Plex_Sans } from "next/font/google"
import ThemeToggle from "@/components/ui/ThemeToggle"
import "./globals.css"

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex",
  display: "swap",
})

export const metadata: Metadata = {
  title: "PSX Signal Lab | Research Dashboard",
  description: "Explore delayed PSX price history, calibrated one-day signal estimates, and out-of-sample model reliability. For education and research only.",
}

const themeBootstrap = `try {
  const savedTheme = localStorage.getItem("psx-theme");
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.classList.toggle("dark", savedTheme ? savedTheme === "dark" : prefersDark);
} catch (_) {
  document.documentElement.classList.toggle("dark", window.matchMedia("(prefers-color-scheme: dark)").matches);
}`

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={plexSans.variable} suppressHydrationWarning>
      <head>
        <Script id="theme-bootstrap" strategy="beforeInteractive">{themeBootstrap}</Script>
      </head>
      <body>
        <header className="site-header">
          <div className="brand-lockup">
            <div className="brand-mark" aria-hidden="true">PS</div>
            <div>
              <span className="brand-name">PSX SIGNAL LAB</span>
              <span className="brand-caption">Independent market research interface</span>
            </div>
          </div>
          <div className="header-right">
            <ThemeToggle />
          </div>
        </header>
        {children}
      </body>
    </html>
  )
}
