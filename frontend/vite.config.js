import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const proxyTarget = env.VITE_PROXY_TARGET || process.env.VITE_PROXY_TARGET || 'http://127.0.0.1:5000'

  return {
    plugins: [
      tailwindcss(),
      react(),
    ],
    server: {
      port: 5175,
      strictPort: true,
      host: '0.0.0.0',
      proxy: {
        '/api': {
          target: proxyTarget,
          changeOrigin: true,
          secure: false,
          configure: (proxy) => {
            proxy.on('error', (err, _req, res) => {
              if (res && !res.headersSent && typeof res.writeHead === 'function') {
                res.writeHead(503, { 'Content-Type': 'application/json' });
                res.end(
                  JSON.stringify({
                    success: false,
                    statusCode: 503,
                    code: 'BACKEND_UNREACHABLE',
                    message: 'Backend server is unreachable. Please start the backend or wait for retry.',
                    detail: err?.code || 'ECONNREFUSED',
                  })
                );
              }
            });
          },
        },
      },
    },
  }
})
