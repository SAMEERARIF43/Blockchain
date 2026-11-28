"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { sendChat } from "@/lib/api"

interface ChatMessage {
  id: number
  role: "user" | "assistant"
  text: string
  modelVersion?: string
  dataAsOf?: string
  disclaimer?: string
}

interface ChatPanelProps {
  symbols: string[]
  activeSymbol: string | null
}

const DISCLAIMER = "AI estimate for education, not financial advice."

export default function ChatPanel({ symbols, activeSymbol }: ChatPanelProps) {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [failedMessage, setFailedMessage] = useState<string | null>(null)
  const nextId = useRef(1)
  const scrollRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = useCallback(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [messages, loading, scrollToBottom])

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim()
      if (!trimmed || loading) return
      setError(null)
      setFailedMessage(null)
      setMessages((prev) => [...prev, { id: nextId.current++, role: "user", text: trimmed }])
      setLoading(true)
      try {
        const response = await sendChat({ message: trimmed, symbols, activeSymbol })
        setMessages((prev) => [
          ...prev,
          {
            id: nextId.current++,
            role: "assistant",
            text: response.reply,
            modelVersion: response.model_version,
            dataAsOf: response.data_as_of,
            disclaimer: response.disclaimer,
          },
        ])
      } catch (err) {
        setError(err instanceof Error ? err.message : "Chat request failed.")
        setFailedMessage(trimmed)
      } finally {
        setLoading(false)
      }
    },
    [loading, symbols, activeSymbol]
  )

  const retry = useCallback(() => {
    if (failedMessage) void send(failedMessage)
  }, [failedMessage, send])

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false)
    },
    []
  )

  useEffect(() => {
    if (!open) return
    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [open, handleKeyDown])

  function submit(event: React.FormEvent) {
    event.preventDefault()
    void send(input)
    setInput("")
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open chat assistant"
          className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-amber-400 text-2xl text-slate-900 shadow-lg shadow-slate-900/30 transition hover:bg-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-200"
        >
          ✦
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-modal="true"
          aria-label="Watchlist chat assistant"
          className="fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col border-l border-slate-700 bg-slate-900 text-slate-100 shadow-2xl"
        >
          <header className="flex items-center justify-between border-b border-slate-700 px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-amber-300">Watchlist assistant</h2>
              <p className="text-xs text-slate-400">
                {symbols.length > 0 ? `Context: ${symbols.join(", ")}` : "No watchlist symbols selected"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close chat assistant"
              className="rounded-md px-2 py-1 text-slate-300 hover:bg-slate-800 hover:text-amber-300"
            >
              ×
            </button>
          </header>

          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {messages.length === 0 && !loading && (
              <p className="text-sm text-slate-400">
                Ask about your selected watchlist symbols — for example “What is the latest signal for{" "}
                {activeSymbol ?? symbols[0] ?? "OGDC"}?”
              </p>
            )}

            {messages.map((message) =>
              message.role === "user" ? (
                <div key={message.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-amber-400/90 px-3 py-2 text-sm text-slate-900">
                    {message.text}
                  </div>
                </div>
              ) : (
                <div key={message.id} className="flex justify-start">
                  <div className="max-w-[90%] rounded-2xl rounded-bl-sm border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100">
                    <p className="whitespace-pre-wrap">{message.text}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      <span className="rounded-full bg-amber-400/15 px-2 py-0.5 font-medium text-amber-300">
                        AI estimate
                      </span>
                      {message.modelVersion && <span>model {message.modelVersion}</span>}
                      {message.dataAsOf && <span>· data as of {message.dataAsOf}</span>}
                    </div>
                    {message.disclaimer && (
                      <p className="mt-1 text-[11px] italic text-slate-500">{message.disclaimer}</p>
                    )}
                  </div>
                </div>
              )
            )}

            {loading && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-bl-sm border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-400">
                  Thinking…
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-red-900/60 bg-red-950/50 px-3 py-2 text-sm text-red-200" role="alert">
                <p>{error}</p>
                <button
                  type="button"
                  onClick={retry}
                  className="mt-1 rounded-md bg-red-900/60 px-2 py-1 text-xs font-medium text-red-100 hover:bg-red-900"
                >
                  Retry
                </button>
              </div>
            )}
          </div>

          <form onSubmit={submit} className="border-t border-slate-700 p-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder={symbols.length === 0 ? "Add symbols to your watchlist first" : "Ask about your watchlist…"}
                aria-label="Chat message"
                disabled={loading || symbols.length === 0}
                className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-amber-400 focus:outline-none disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={loading || symbols.length === 0 || input.trim().length === 0}
                className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Send
              </button>
            </div>
            <p className="mt-2 text-center text-[11px] text-slate-500">{DISCLAIMER}</p>
          </form>
        </section>
      )}
    </>
  )
}
