// PSX Signal Lab — start both dev servers together (Windows-friendly alternative to `make dev`)
// Usage: npm run dev   (run from the repository root)
//
// Spawns:
//   - FastAPI (uvicorn) on http://localhost:8000   (cwd: apps/api)
//   - Next.js on http://localhost:3000             (cwd: apps/web)

const { spawn } = require("child_process")
const path = require("path")

const ROOT = path.resolve(__dirname)
const API_DIR = path.join(ROOT, "apps", "api")
const WEB_DIR = path.join(ROOT, "apps", "web")

// Locate the venv python (Windows: .venv/Scripts/python.exe, Unix: .venv/bin/python)
function venvPython() {
  const winPy = path.join(API_DIR, ".venv", "Scripts", "python.exe")
  const unixPy = path.join(API_DIR, ".venv", "bin", "python")
  const fs = require("fs")
  if (fs.existsSync(winPy)) return winPy
  if (fs.existsSync(unixPy)) return unixPy
  return "python"
}

const apiPy = venvPython()

const api = spawn(apiPy, ["-m", "uvicorn", "app.main:app", "--reload", "--port", "8000"], {
  cwd: API_DIR,
  stdio: "inherit",
  shell: true,
})

const web = spawn("npm", ["run", "dev"], {
  cwd: WEB_DIR,
  stdio: "inherit",
  shell: true,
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
console.log("  API  -> http://localhost:8000  (uvicorn)")
console.log("  Web  -> http://localhost:3000  (Next.js)")
