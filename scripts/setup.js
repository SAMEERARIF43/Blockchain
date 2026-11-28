// PSX Signal Lab — one-command install.
// 1) Python venv at backend/.venv + pip install -r requirements.txt
// 2) npm install in frontend/
// Usage: npm run setup   (run from the repository root)

const { spawnSync } = require("child_process")
const path = require("path")
const fs = require("fs")

const ROOT = path.resolve(__dirname, "..")
const API_DIR = path.join(ROOT, "backend")
const VENV = path.join(API_DIR, ".venv")
const win = process.platform === "win32"
const venvPython = path.join(VENV, win ? "Scripts" : "bin", win ? "python.exe" : "python")
const venvPip = path.join(VENV, win ? "Scripts" : "bin", win ? "pip.exe" : "pip")

function run(cmd, args, cwd, shell = false) {
  console.log(`\n> ${cmd} ${args.join(" ")}  (cwd: ${path.relative(ROOT, cwd) || "."})`)
  const res = spawnSync(cmd, args, { cwd, stdio: "inherit", shell })
  if (res.status !== 0) {
    console.error(`Command failed with exit code ${res.status}`)
    process.exit(res.status || 1)
  }
}

// 1) Python environment
if (!fs.existsSync(venvPython)) {
  run("python", ["-m", "venv", VENV], ROOT)
}
run(venvPython, ["-m", "pip", "install", "--upgrade", "pip"], API_DIR)
run(venvPython, ["-m", "pip", "install", "-r", path.join(ROOT, "requirements.txt")], API_DIR)

// 2) Frontend dependencies
run("npm", ["install"], path.join(ROOT, "frontend"), win)

console.log("\nSetup complete. Next: npm run build && npm start   (or npm run dev for hot reload)")
