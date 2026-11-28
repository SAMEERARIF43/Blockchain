// PSX Signal Lab — production server: ONE process, ONE port.
// Serves the FastAPI backend (which also serves the static frontend build).
// Usage: npm start   (PORT env var, default 8090)

const { spawn } = require("child_process")
const path = require("path")
const fs = require("fs")

const ROOT = path.resolve(__dirname, "..")
const API_DIR = path.join(ROOT, "backend")
const PORT = process.env.PORT || "8090"

function loadEnv() {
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

function venvPython() {
  const winPy = path.join(API_DIR, ".venv", "Scripts", "python.exe")
  const unixPy = path.join(API_DIR, ".venv", "bin", "python")
  if (fs.existsSync(winPy)) return winPy
  if (fs.existsSync(unixPy)) return unixPy
  return "python"
}

const env = { ...process.env, ...loadEnv(), PORT }

const outDir = path.join(ROOT, "frontend", "out")
if (!fs.existsSync(path.join(outDir, "index.html"))) {
  console.error("frontend/out/index.html not found — run `npm run build` first.")
  process.exit(1)
}

const py = spawn(venvPython(), ["-m", "uvicorn", "backend.app.main:app", "--host", "0.0.0.0", "--port", PORT], {
  cwd: ROOT,
  stdio: "inherit",
  env,
})

py.on("exit", (code) => process.exit(code === null ? 1 : code))
process.on("SIGINT", () => py.kill())
process.on("SIGTERM", () => py.kill())

console.log(`PSX Signal Lab — http://localhost:${PORT}`)
