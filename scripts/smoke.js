// PSX Signal Lab — smoke test against a running server.
// Checks: UI loads, health endpoint, and the model/signal endpoint.
// Usage: npm run smoke   (BASE_URL env var, default http://localhost:8090)

const BASE = process.env.BASE_URL || `http://localhost:${process.env.PORT || "8090"}`

async function get(path) {
  const res = await fetch(`${BASE}${path}`)
  return { status: res.status, body: await res.text(), type: res.headers.get("content-type") || "" }
}

async function post(path, json) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(json),
  })
  return { status: res.status, body: await res.json().catch(() => null) }
}

let failures = 0
function check(name, ok, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`)
  if (!ok) failures++
}

async function main() {
  console.log(`Smoke testing ${BASE}\n`)

  const health = await get("/api/v1/health")
  check("GET /api/v1/health", health.status === 200 && JSON.parse(health.body).status === "ok")

  const signals = await post("/api/v1/signals/query", { symbols: ["OGDC"], horizon: "1d" })
  const sigOk =
    signals.status === 200 &&
    Array.isArray(signals.body?.signals) &&
    signals.body.signals.length === 1
  check("POST /api/v1/signals/query (model endpoint)", sigOk, `status=${signals.status}`)

  const ui = await get("/")
  check("GET / serves UI", ui.status === 200 && ui.body.includes("PSX Signal Lab"), `status=${ui.status}`)

  const stocks = await get("/api/v1/stocks")
  check("GET /api/v1/stocks", stocks.status === 200 && stocks.body.includes('"stocks"'))

  console.log(failures === 0 ? "\nAll smoke checks passed." : `\n${failures} check(s) failed.`)
  process.exit(failures === 0 ? 0 : 1)
}

main().catch((err) => {
  console.error(`Smoke test error: ${err.message}`)
  process.exit(1)
})
