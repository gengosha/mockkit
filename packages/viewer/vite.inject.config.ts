import { resolve } from 'node:path'
import { defineConfig } from 'vite'

export default defineConfig({
  publicDir: false,
  build: {
    outDir: 'public',
    emptyOutDir: false,
    rollupOptions: {
      input: resolve(__dirname, 'inject/js/index.ts'),
      output: {
        format: 'iife',
        entryFileNames: 'inject.js',
        inlineDynamicImports: true,
      },
    },
  },
})
