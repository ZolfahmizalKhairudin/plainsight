import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync, constants } from 'node:zlib'

// Writes a .gz copy next to each text asset so the FastAPI server can send
// compressed files without compressing on every request (no extra packages).
function precompress() {
  let outDir = 'dist'
  return {
    name: 'plainsight-precompress',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir
    },
    closeBundle() {
      const walk = dir =>
        readdirSync(dir).forEach(name => {
          const file = join(dir, name)
          if (statSync(file).isDirectory()) return walk(file)
          if (!/\.(js|css|html|svg|json|webmanifest)$/.test(name)) return
          const source = readFileSync(file)
          if (source.length < 1024) return
          writeFileSync(`${file}.gz`, gzipSync(source, { level: constants.Z_BEST_COMPRESSION }))
        })
      walk(outDir)
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = env.BACKEND_URL || 'http://127.0.0.1:8000'
  const proxy = { '/api': target, '/uploads': target }
  return {
    plugins: [react(), precompress()],
    server: { port: 5173, strictPort: true, proxy },
    preview: { port: 4173, strictPort: true, proxy },
    build: {
      target: 'es2020',
      cssCodeSplit: true,
      rollupOptions: {
        output: {
          // React and the router change rarely, so they get their own long-cached chunk.
          // Page-specific libraries stay with the lazy pages that use them.
          manualChunks(id) {
            if (/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom|@remix-run)\//.test(id))
              return 'vendor-react'
          },
        },
      },
    },
  }
})
