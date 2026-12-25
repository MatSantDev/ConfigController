/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig({
  // um único index.html que abre com dois cliques
  plugins: [react(), viteSingleFile()],
  test: { environment: 'jsdom', globals: true, setupFiles: ['src/test/setup.ts'] },
})
