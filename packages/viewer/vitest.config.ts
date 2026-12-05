import { defineConfig } from 'vitest/config'

// Kept separate from vite.config.ts so that tests do not load the Cloudflare and Vue plugins.
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
  },
})
