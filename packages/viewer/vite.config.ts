import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig, type PluginOption } from 'vite'
import ssrPlugin from 'vite-ssr-components/plugin'

export default defineConfig(() => {
  return {
    plugins: [cloudflare(), ssrPlugin(), vue(), tailwindcss()] as PluginOption[],
    environments: {
      ssr: {
        build: {
          ssr: 'src/index.tsx',
          outDir: 'dist/ssr',
          emptyOutDir: false,
        },
      },
    },
    server: {
      hmr: {
        overlay: false,
      },
    },
  }
})
