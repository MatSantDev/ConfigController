/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'
import pkg from './package.json' with { type: 'json' }

// o aviso da página-fonte só faz sentido fora do Vite
const semAviso: Plugin = {
  name: 'sem-aviso',
  transformIndexHtml: (html) => html.replace(/\s*<!-- aviso -->[\s\S]*?<!-- \/aviso -->\s*/, ''),
}

const built = new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', '')

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(pkg.version), __BUILD_TIME__: JSON.stringify(built) },
  // um único index.html que abre com dois cliques
  plugins: [semAviso, react(), viteSingleFile()],
  test: { environment: 'jsdom', globals: true, setupFiles: ['src/test/setup.ts'] },
})
