import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    coverage: {
      include: ['src/**/*.ts'],
      // index.ts only starts the process (signals and listen); the E2E tests run it.
      exclude: ['src/**/*.test.ts', 'src/index.ts'],
      thresholds: { 100: true },
    },
  },
})
