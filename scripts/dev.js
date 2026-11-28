// PSX Signal Lab — start both dev servers together (Windows-friendly alternative to `make dev`)
// Usage: npm run dev   (run from the repository root)
//
// Spawns:
//   - FastAPI (uvicorn) on http://localhost:$API_PORT   (cwd: apps/api)
//   - Next.js on http://localhost:3000                 (cwd: apps/web)

const { spawn } = require("child_process")
const path = require("path")

const ROOT = path.resolve(__dirname, "..")
const API_DIR = path.join(ROOT, "apps", "api")
const WEB_DIR = path.join(ROOT, "apps", "web")

// Load .env manually (API_PORT, API_ALLOWED_ORIGIN, NEXT_PUBLIC_API_BASE_URL)
function loadEnv() {
  const fs = require("fs")
  const envPath = path.join(ROOT, ".env")
  const env = {}
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, "utf-8").split("\n").forEach((line) => {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith("#")) return
      const eq = trimmed.indexOf("=")
      if (eq > 0) env[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim()
    })
  }
  return env
}

const env = loadEnv()
const API_PORT = env.API_PORT || "8080"

// Locate the venv python (Windows: .venv/Scripts/python.exe, Unix: .venv/bin/python)
function venvPython() {
  const fs = require("fs")
  const winPy = path.join(API_DIR, ".venv", "Scripts", "python.exe")
  const unixPy = path.join(API_DIR, ".venv", "bin", "python")
  if (fs.existsSync(winPy)) return winPy
  if (fs.existsSync(unixPy)) return unixPy
  return "python"
}

const apiPy = venvPython()

// Start uvicorn WITHOUT --reload by default (--reload causes file-watcher storms on Windows).
// Use `npm run dev:reload` for the reload variant.
const api = spawn(apiPy, ["-m", "uvicorn", "app.main:app", "--port", API_PORT], {
  cwd: API_DIR,
  stdio: "inherit",
  env: { ...process.env, ...env },
})

const webShell = process.env.ComSpec || "C:\\Windows\\System32\\cmd.exe"
const web = spawn(webShell, ["/c", "npm run dev"], {
  cwd: WEB_DIR,
  stdio: "inherit",
  env: { ...process.env, ...env },
})

let exited = false
function cleanup(code) {
  if (exited) return
  exited = true
  api.kill()
  web.kill()
  process.exit(code === null ? 1 : code)
}

api.on("exit", (code) => {
  console.error(`\nAPI server exited with code ${code}`)
  cleanup(code)
})
web.on("exit", (code) => {
  console.error(`\nWeb server exited with code ${code}`)
  cleanup(code)
})

process.on("SIGINT", () => cleanup(0))
process.on("SIGTERM", () => cleanup(0))

console.log("PSX Signal Lab — starting both dev servers")
console.log(`  API  -> http://localhost:${API_PORT}  (uvicorn)`)
console.log(`  Web  -> http://localhost:3000        (Next.js)`)
