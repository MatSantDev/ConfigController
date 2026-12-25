/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// o aviso da página-fonte só faz sentido fora do Vite
const semAviso: Plugin = {
  name: 'sem-aviso',
  transformIndexHtml: (html) => html.replace(/\s*<!-- aviso -->[\s\S]*?<!-- \/aviso -->\s*/, ''),
}

export default defineConfig({
  // um único index.html que abre com dois cliques
  plugins: [semAviso, react(), viteSingleFile()],
  test: { environment: 'jsdom', globals: true, setupFiles: ['src/test/setup.ts'] },
})
