/** @type {import('next').NextConfig} */
const API_PORT = process.env.API_PORT || "8090"
const isProdBuild = process.env.NODE_ENV === "production"

const nextConfig = {
  reactStrictMode: true,
  turbopack: {
    root: __dirname,
  },
  // Production: emit a fully static site into frontend/out, served by FastAPI.
  // `output: 'export'` is incompatible with dev-only rewrites, so they are only
  // enabled outside production builds (i.e. `next dev`).
  ...(isProdBuild
    ? { output: "export" }
    : {
        async rewrites() {
          return [
            {
              source: "/api/:path*",
              destination: `http://localhost:${API_PORT}/api/:path*`,
            },
          ]
        },
      }),
}

module.exports = nextConfig
