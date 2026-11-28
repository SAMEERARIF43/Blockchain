// PSX Signal Lab — one-command build
// Builds the Next.js frontend to static files (frontend/out/)
// Usage: npm run build

const { spawnSync } = require("child_process")
const path = require("path")

const ROOT = path.resolve(__dirname, "..")

function run(cmd, args, cwd) {
  const result = spawnSync(cmd, args, {
    cwd: cwd || ROOT,
    stdio: "inherit",
    shell: true,
    env: { ...process.env },
  })
  if (result.status !== 0) {
    console.error(`\nFailed: ${cmd} ${args.join(" ")} (exit ${result.status})`)
    process.exit(result.status)
  }
  return result
}

console.log("PSX Signal Lab — build\n")

// Build Next.js frontend to static export (frontend/out/)
console.log("[1/1] Building frontend static export...")
run("npm", ["run", "build"], path.join(ROOT, "frontend"))

const outDir = path.join(ROOT, "frontend", "out")
if (!require("fs").existsSync(outDir)) {
  console.error(`\nExpected frontend static output at ${outDir} but it does not exist.`)
  console.error("Make sure next.config.js has output: 'export'.")
  process.exit(1)
}

console.log(`\nBuild complete. Static files at: ${outDir}`)
console.log("Run: npm start")
