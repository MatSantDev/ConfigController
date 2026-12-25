// mesmo --bg do styles/base.css, pra barra do navegador no celular acompanhar a página
const THEME_COLOR = { light: '#f5f4f8', dark: '#141416' }

// sem escolha a página segue o prefers-color-scheme; o botão fixa o oposto do q tá na tela
export function flipTheme() {
  const root = document.documentElement
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
  const next = dark ? 'light' : 'dark'
  root.dataset.theme = next
  // tema fixo: as duas metas (uma por media) passam a ter a mesma cor
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', THEME_COLOR[next]))
}
