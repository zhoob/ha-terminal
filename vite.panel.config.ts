// Builds the sidebar panel: one ES module (ha-terminal.js), its stylesheet (ha-terminal.css) and fonts, into the
// integration's frontend folder, which Home Assistant serves. `npm run build:panel`.
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  // Inside Home Assistant the panel uses the signed-in user's login: never a token from a file.
  define: { 'import.meta.env.VITE_HA_TOKEN': 'undefined', 'process.env.NODE_ENV': JSON.stringify('production') },
  base: './',
  // Only the panel's own files (no favicon from public/).
  publicDir: false,
  build: {
    outDir: 'custom_components/ha_terminal/frontend',
    emptyOutDir: true,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 4000,
    lib: { entry: 'src/panel.tsx', formats: ['es'], fileName: () => 'ha-terminal.js', cssFileName: 'ha-terminal' },
    rollupOptions: { output: { inlineDynamicImports: true, assetFileNames: '[name][extname]' } },
  },
})
