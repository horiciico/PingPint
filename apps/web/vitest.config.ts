import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.{ts,tsx}'], // e2e/ belongs to Playwright
      coverage: {
        include: ['src/**/*.{ts,tsx}'],
        // main.tsx only mounts the app, src/test/ is test support, *.d.ts has no code.
        exclude: ['src/**/*.test.{ts,tsx}', 'src/main.tsx', 'src/test/**', 'src/**/*.d.ts'],
        thresholds: { 100: true },
      },
    },
  }),
)
