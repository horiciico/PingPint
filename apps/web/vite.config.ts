/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

// Vite only runs inside Docker (D-019). File changes on a Windows or macOS host do not
// reach the container as events, so the dev server polls for them.
export default defineConfig({
  plugins: [react()],
  // Read the shared package from its source, so edits there reload without a rebuild.
  resolve: {
    alias: { '@pingpint/shared': fileURLToPath(new URL('../../packages/shared/src/index.ts', import.meta.url)) },
  },
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    watch: { usePolling: true },
    // The API is on the same address as the site (D-023).
    proxy: { '/api': { target: 'http://server:3000', xfwd: true } },
  },
  test: { environment: 'jsdom' },
})
