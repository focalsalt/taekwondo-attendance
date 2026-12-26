import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// 本機用 pnpm dev 直接跑 api/coaches.js（vercel dev 在本機起不來）；部署時由 Vercel 執行，這段不生效
const localApi = () => ({
  name: 'local-api',
  apply: 'serve',
  configureServer(server) {
    // 只放進伺服器程序的環境變數；沒有 VITE_ 前綴的值不會進到前端
    const env = loadEnv(server.config.mode, server.config.root, '')
    process.env.VITE_SUPABASE_URL ??= env.VITE_SUPABASE_URL
    process.env.SUPABASE_SECRET_KEY ??= env.SUPABASE_SECRET_KEY

    server.middlewares.use('/api/coaches', async (req, res) => {
      try {
        const chunks = []
        for await (const chunk of req) chunks.push(chunk)
        const { default: api } = await server.ssrLoadModule('/api/coaches.js')
        const response = await api.fetch(
          new Request('http://localhost/api/coaches', {
            method: req.method,
            headers: req.headers,
            body: chunks.length ? Buffer.concat(chunks) : undefined,
          }),
        )
        res.writeHead(response.status, Object.fromEntries(response.headers))
        res.end(await response.text())
      } catch (error) {
        server.config.logger.error(`local-api ${error.message}`)
        res.writeHead(500, { 'content-type': 'application/json' })
        res.end('{"error":"操作失敗，請稍後再試"}')
      }
    })
  },
})

export default defineConfig({
  plugins: [react(), localApi()],
  server: { host: '127.0.0.1', port: 5173 },
})
