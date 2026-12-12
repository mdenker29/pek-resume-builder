import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// In `npm run dev`, serve /api/draft from api/draft.js (on Vercel it runs as a serverless function).
// Env comes from .env.local (server-side only: nothing without a VITE_ prefix reaches the browser).
// With no GEMINI_API_KEY, a built-in mock model is used so the whole flow works without a key.
function apiDevServer() {
  return {
    name: 'pek-api-dev',
    configureServer(server) {
      const fileEnv = loadEnv(server.config.mode, process.cwd(), '');
      const env = { ...process.env, ...fileEnv };
      env.ALLOWED_ORIGINS = env.ALLOWED_ORIGINS || 'http://localhost:5173';
      if (!env.GEMINI_API_KEY && env.GEMINI_MOCK !== '0') {
        env.GEMINI_MOCK = '1';
        server.config.logger.info('[pek] No GEMINI_API_KEY in .env.local: /api/draft uses the mock model.');
      }
      server.middlewares.use('/api/draft', async (req, res) => {
        const port = server.config.server.port || 5173;
        const origins = new Set([...env.ALLOWED_ORIGINS.split(','), `http://localhost:${port}`, `http://127.0.0.1:${port}`]);
        const mod = await server.ssrLoadModule('/api/draft.js');
        await mod.default(req, res, { env: { ...env, ALLOWED_ORIGINS: [...origins].join(',') } });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), apiDevServer()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.js'],
    include: ['tests/unit/**/*.test.{js,jsx}'],
  },
});
